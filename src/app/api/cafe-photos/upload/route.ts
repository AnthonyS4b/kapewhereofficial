import crypto from "node:crypto";
import { NextResponse } from "next/server";
import {
  buildStoragePhotoUrl,
  CAFE_PHOTOS_BUCKET,
  detectImageExtension,
  MAX_PHOTO_BYTES,
} from "@/lib/cafe-photos";
import { getServerClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const authSupabase = await getServerClient();
  if (!authSupabase) {
    return NextResponse.json(
      { error: "Storage service is not configured." },
      { status: 503 },
    );
  }

  const {
    data: { user },
  } = await authSupabase.auth.getUser();

  if (!user) {
    return NextResponse.json(
      { error: "Please sign in with Google before uploading photos." },
      { status: 401 },
    );
  }

  const { data: profile } = await authSupabase
    .from("profiles")
    .select("account_status")
    .eq("id", user.id)
    .maybeSingle();

  if (profile?.account_status === "suspended") {
    return NextResponse.json(
      { error: "Your account is currently suspended from uploading photos." },
      { status: 403 },
    );
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { error: "Expected multipart form data." },
      { status: 400 },
    );
  }

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json(
      { error: "Select an image file to upload." },
      { status: 400 },
    );
  }

  if (file.size === 0 || file.size > MAX_PHOTO_BYTES) {
    return NextResponse.json(
      { error: "Each photo must be 5 MB or smaller." },
      { status: 400 },
    );
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const detected = detectImageExtension(buffer);
  if (!detected) {
    return NextResponse.json(
      { error: "Only JPEG, PNG, and WebP images are supported." },
      { status: 400 },
    );
  }

  const storagePath = `${user.id}/${crypto.randomUUID()}.${detected.ext}`;
  const { error: uploadErr } = await authSupabase.storage
    .from(CAFE_PHOTOS_BUCKET)
    .upload(storagePath, buffer, {
      contentType: detected.mime,
      upsert: false,
    });

  if (uploadErr) {
    console.error("Contributor photo upload failed", uploadErr);
    const msg = uploadErr.message?.toLowerCase() ?? "";
    const detail = msg.includes("bucket") || msg.includes("not found")
      ? "Photo storage bucket is not configured yet (apply migration 0004)."
      : msg.includes("row-level security") || msg.includes("policy")
        ? "Storage permission denied for this account."
        : "Could not upload image. Please try again.";
    return NextResponse.json({ error: detail }, { status: 500 });
  }

  const publicUrl = buildStoragePhotoUrl(storagePath);
  if (!publicUrl) {
    return NextResponse.json(
      { error: "Photo uploaded, but storage URL could not be resolved." },
      { status: 500 },
    );
  }

  return NextResponse.json({
    storagePath,
    publicUrl,
  });
}
