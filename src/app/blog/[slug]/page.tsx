import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, Compass, Plus } from "lucide-react";
import CopyLinkButton from "@/components/copy-link-button";
import DitherBackground from "@/components/dither-background";
import {
  BLOG_POSTS,
  formatBlogDate,
  getBlogPostBySlug,
  type BlogBlock,
} from "@/data/blog-posts";

export function generateStaticParams() {
  return BLOG_POSTS.map((post) => ({ slug: post.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const post = getBlogPostBySlug(slug);
  if (!post) return { title: "Article not found" };

  return {
    title: post.title,
    description: post.deck,
    openGraph: {
      title: post.title,
      description: post.deck,
      type: "article",
      publishedTime: post.publishedAt,
    },
  };
}

function renderBlock(block: BlogBlock, index: number) {
  switch (block.type) {
    case "paragraph":
      return (
        <p
          key={index}
          className="text-base leading-[1.8] text-espresso/85 dark:text-[#d8cdc0] sm:text-[17px]"
        >
          {block.text}
        </p>
      );
    case "subheading":
      return (
        <h3
          key={index}
          className="pt-2 font-display text-lg font-bold text-espresso dark:text-[#f5efe6] sm:text-xl"
        >
          {block.text}
        </h3>
      );
    case "list":
      if (block.ordered) {
        return (
          <ol
            key={index}
            className="list-decimal space-y-2.5 pl-5 text-base leading-7 text-espresso/85 dark:text-[#d8cdc0] sm:text-[17px]"
          >
            {block.items.map((item) => (
              <li key={item} className="pl-1">
                {item}
              </li>
            ))}
          </ol>
        );
      }
      return (
        <ul
          key={index}
          className="list-disc space-y-2.5 pl-5 text-base leading-7 text-espresso/85 dark:text-[#d8cdc0] sm:text-[17px]"
        >
          {block.items.map((item) => (
            <li key={item} className="pl-1">
              {item}
            </li>
          ))}
        </ul>
      );
    case "callout":
      return (
        <aside
          key={index}
          className="rounded-xl border-l-4 border-caramel bg-[#f4efe6] p-5 dark:border-amber-400 dark:bg-[#191410]"
        >
          <p className="font-display text-base font-bold text-espresso dark:text-[#f5efe6]">
            {block.title}
          </p>
          <p className="mt-1.5 text-sm leading-6 text-espresso/80 dark:text-[#b8a998]">
            {block.body}
          </p>
        </aside>
      );
    case "table":
      return (
        <div
          key={index}
          className="overflow-x-auto rounded-xl border border-espresso/15 bg-white dark:border-white/14 dark:bg-[#1c1612]"
        >
          <table className="w-full border-collapse text-left text-sm">
            {block.caption && (
              <caption className="border-b border-espresso/10 bg-[#faf7f2] px-4 py-2.5 text-left text-xs font-medium text-espresso/70 dark:border-white/10 dark:bg-[#251d17] dark:text-[#b8a998]">
                {block.caption}
              </caption>
            )}
            <thead>
              <tr className="border-b border-espresso/12 bg-[#faf7f2]/60 text-xs font-semibold text-espresso dark:border-white/12 dark:bg-[#251d17]/75 dark:text-[#f5efe6]">
                {block.headers.map((header) => (
                  <th key={header} className="px-4 py-2.5">
                    {header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-espresso/10 dark:divide-white/10">
              {block.rows.map((row) => (
                <tr key={row[0]}>
                  <td className="px-4 py-3 font-medium text-espresso dark:text-[#f5efe6]">
                    {row[0]}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-caramel-ink dark:text-amber-400">
                    {row[1]}
                  </td>
                  <td className="px-4 py-3 text-espresso/75 dark:text-[#b8a998]">{row[2]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
  }
}

export default async function BlogArticlePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const post = getBlogPostBySlug(slug);
  if (!post) notFound();

  const currentIndex = BLOG_POSTS.findIndex((item) => item.slug === post.slug);
  const relatedPosts = BLOG_POSTS.filter((item) => item.slug !== post.slug).slice(
    0,
    2,
  );
  const nextPost =
    currentIndex >= 0 && currentIndex + 1 < BLOG_POSTS.length
      ? BLOG_POSTS[currentIndex + 1]
      : BLOG_POSTS[0];

  return (
    <article>
      {/* Article Header */}
      <header className="relative overflow-hidden border-b border-espresso/15 bg-[#f6f1e8]/80 dark:border-white/12 dark:bg-[#191410]/85">
        <DitherBackground variant="subtle" />
        <div className="relative mx-auto max-w-6xl px-4 pb-8 pt-7 sm:pb-12 sm:pt-10">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Link
              href="/blog"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-espresso/75 transition hover:text-espresso dark:text-[#b8a998] dark:hover:text-[#f5efe6]"
            >
              <ArrowLeft className="size-3.5" />
              All field notes
            </Link>
            <CopyLinkButton />
          </div>

          <div className="mt-6 max-w-3xl">
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <span className="rounded-md border border-espresso/16 bg-white px-2.5 py-0.5 font-semibold text-caramel-ink dark:border-white/14 dark:bg-[#1c1612] dark:text-amber-400">
                {post.category}
              </span>
              <time
                dateTime={post.publishedAt}
                className="font-mono text-xs text-espresso/65 dark:text-[#b8a998]"
              >
                {formatBlogDate(post.publishedAt)}
              </time>
              <span className="font-mono text-xs text-espresso/60 dark:text-[#b8a998]">
                {post.readMinutes} min read
              </span>
            </div>

            <h1 className="mt-4 font-display text-3xl font-bold leading-[1.06] tracking-[-0.025em] text-espresso dark:text-[#f5efe6] sm:text-5xl">
              {post.title}
            </h1>

            <p className="mt-4 max-w-[58ch] text-base leading-7 text-espresso/75 dark:text-[#b8a998] sm:text-lg sm:leading-8">
              {post.deck}
            </p>

            <p className="mt-5 text-xs font-medium text-espresso/65 dark:text-[#b8a998]">
              Written by <span className="text-espresso dark:text-[#f5efe6]">{post.author}</span> (
              {post.authorRole})
            </p>
          </div>
        </div>
      </header>

      {/* Main Reading Spread */}
      <div className="mx-auto max-w-6xl px-4 py-8 sm:py-12">
        <div className="grid grid-cols-[minmax(0,1fr)] gap-10 lg:grid-cols-[minmax(0,1fr)_280px] lg:items-start lg:gap-12">
          {/* Article Body */}
          <div className="min-w-0">
            <details className="mb-6 max-w-[66ch] rounded-xl border border-espresso/15 bg-white p-4 dark:border-white/14 dark:bg-[#1c1612] lg:hidden">
              <summary className="cursor-pointer font-display text-sm font-bold text-espresso dark:text-[#f5efe6]">
                In this article ({post.sections.length} sections)
              </summary>
              <ol className="mt-3 space-y-2 border-l border-espresso/15 pl-3.5 dark:border-white/14">
                {post.sections.map((section) => (
                  <li key={section.id}>
                    <a
                      href={`#${section.id}`}
                      className="block py-0.5 text-xs leading-5 text-espresso/75 transition hover:text-caramel-ink dark:text-[#b8a998] dark:hover:text-amber-400"
                    >
                      {section.heading}
                    </a>
                  </li>
                ))}
              </ol>
            </details>

            <figure className="max-w-[66ch]">
              <div className="relative aspect-[16/9] overflow-hidden rounded-xl border border-espresso/15 bg-latte dark:border-white/14 dark:bg-[#251d17]">
                <Image
                  src={post.image}
                  alt={post.imageAlt}
                  fill
                  priority
                  sizes="(max-width: 1024px) 100vw, 760px"
                  className="object-cover"
                />
              </div>
              <figcaption className="mt-2.5 text-xs leading-5 text-espresso/60 dark:text-[#b8a998]">
                {post.imageCaption}
              </figcaption>
            </figure>

            <div className="mt-9 max-w-[66ch] space-y-10">
              {post.sections.map((section) => (
                <section
                  key={section.id}
                  id={section.id}
                  className="scroll-mt-24 space-y-4"
                >
                  <h2 className="font-display text-2xl font-bold leading-tight tracking-[-0.015em] text-espresso dark:text-[#f5efe6] sm:text-[1.75rem]">
                    {section.heading}
                  </h2>
                  <div className="space-y-4">
                    {section.blocks.map((block, index) =>
                      renderBlock(block, index),
                    )}
                  </div>
                </section>
              ))}
            </div>

            {/* Bottom Continue Reading */}
            <div className="mt-12 max-w-[66ch] border-t border-espresso/15 pt-8 dark:border-white/12">
              <div className="flex flex-col gap-4 rounded-xl border border-espresso/15 bg-white p-5 dark:border-white/14 dark:bg-[#1c1612] sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-xs font-medium text-espresso/60 dark:text-[#b8a998]">
                    Next field note
                  </p>
                  <p className="mt-0.5 font-display text-lg font-bold text-espresso dark:text-[#f5efe6]">
                    {nextPost.title}
                  </p>
                </div>
                <Link
                  href={`/blog/${nextPost.slug}`}
                  className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg bg-espresso px-4 text-xs font-semibold text-cream transition hover:bg-espresso/90 dark:bg-amber-400 dark:text-[#14100d] dark:hover:bg-amber-300"
                >
                  Read next
                  <ArrowRight className="size-3.5" />
                </Link>
              </div>
            </div>
          </div>

          {/* Sticky Table of Contents & Related Links */}
          <aside className="space-y-5 lg:sticky lg:top-20">
            <nav
              aria-label="In this article"
              className="rounded-xl border border-espresso/15 bg-white p-5 dark:border-white/14 dark:bg-[#1c1612]"
            >
              <p className="font-display text-sm font-bold text-espresso dark:text-[#f5efe6]">
                In this article
              </p>
              <ol className="mt-3 space-y-2 border-l border-espresso/15 pl-3.5 dark:border-white/14">
                {post.sections.map((section) => (
                  <li key={section.id}>
                    <a
                      href={`#${section.id}`}
                      className="block text-xs leading-5 text-espresso/70 transition hover:text-caramel-ink dark:text-[#b8a998] dark:hover:text-amber-400"
                    >
                      {section.heading}
                    </a>
                  </li>
                ))}
              </ol>
            </nav>

            <div className="rounded-xl border border-espresso/15 bg-[#f4efe6]/85 p-5 dark:border-white/14 dark:bg-[#191410]">
              <p className="font-display text-sm font-bold text-espresso dark:text-[#f5efe6]">
                Put this into practice
              </p>
              <p className="mt-1 text-xs leading-5 text-espresso/70 dark:text-[#b8a998]">
                Test live opening hours, work specs, and walking routes across
                Philippine coffee hubs.
              </p>
              <div className="mt-3.5 space-y-2">
                <Link
                  href={post.ctaHref}
                  className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-espresso px-3.5 text-xs font-semibold text-cream transition hover:bg-espresso/90 dark:bg-amber-400 dark:text-[#14100d] dark:hover:bg-amber-300"
                >
                  <Compass className="size-3.5 text-amber-300 dark:text-[#14100d]" />
                  {post.ctaLabel}
                </Link>
                <Link
                  href="/suggest"
                  className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg border border-espresso/18 bg-white px-3.5 text-xs font-semibold text-espresso transition hover:border-espresso/35 dark:border-white/16 dark:bg-[#251d17] dark:text-[#f5efe6] dark:hover:border-white/30"
                >
                  <Plus className="size-3.5 text-caramel dark:text-amber-400" />
                  Suggest a cafe
                </Link>
              </div>
            </div>

            {relatedPosts.length > 0 && (
              <div className="rounded-xl border border-espresso/15 bg-white p-5 dark:border-white/14 dark:bg-[#1c1612]">
                <p className="font-display text-sm font-bold text-espresso dark:text-[#f5efe6]">
                  More guides
                </p>
                <ul className="mt-3 divide-y divide-espresso/10 dark:divide-white/10">
                  {relatedPosts.map((related) => (
                    <li key={related.slug} className="py-2.5 first:pt-0 last:pb-0">
                      <Link
                        href={`/blog/${related.slug}`}
                        className="group block"
                      >
                        <p className="text-xs font-semibold leading-5 text-espresso transition group-hover:text-caramel-ink dark:text-[#f5efe6] dark:group-hover:text-amber-400">
                          {related.title}
                        </p>
                        <p className="mt-0.5 font-mono text-[11px] text-espresso/55 dark:text-[#b8a998]">
                          {related.readMinutes} min read
                        </p>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </aside>
        </div>
      </div>
    </article>
  );
}
