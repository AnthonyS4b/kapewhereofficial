"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowRight, ArrowUpRight, Search, X } from "lucide-react";
import {
  BLOG_CATEGORIES,
  BLOG_POSTS,
  formatBlogDate,
  type BlogCategory,
} from "@/data/blog-posts";

export default function BlogIndex() {
  const [category, setCategory] = useState<"All" | BlogCategory>("All");
  const [query, setQuery] = useState("");

  const filteredPosts = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return BLOG_POSTS.filter((post) => {
      if (category !== "All" && post.category !== category) return false;
      if (!needle) return true;
      const sectionText = post.sections
        .map((s) => s.heading)
        .join(" ")
        .toLowerCase();
      return (
        post.title.toLowerCase().includes(needle) ||
        post.deck.toLowerCase().includes(needle) ||
        post.category.toLowerCase().includes(needle) ||
        sectionText.includes(needle)
      );
    });
  }, [category, query]);

  const showLeadFeature =
    category === "All" && !query.trim() && filteredPosts.length > 0;
  const leadPost = showLeadFeature ? filteredPosts[0] : null;
  const archivePosts = showLeadFeature ? filteredPosts.slice(1) : filteredPosts;

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:py-10">
      {/* Category Filters + Search */}
      <div className="flex flex-col gap-3 border-b border-espresso/15 pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div
          role="group"
          aria-label="Filter articles by topic"
          className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5"
        >
          {BLOG_CATEGORIES.map((item) => {
            const active = category === item;
            return (
              <button
                key={item}
                type="button"
                aria-pressed={active}
                onClick={() => setCategory(item)}
                className={`shrink-0 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                  active
                    ? "border-espresso bg-espresso text-cream"
                    : "border-espresso/16 bg-white text-espresso/75 hover:border-espresso/35 hover:text-espresso"
                }`}
              >
                {item === "All" ? "All notes" : item}
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-espresso/45" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search articles and guides"
            aria-label="Search blog articles"
            className="h-9 w-full rounded-lg border border-espresso/18 bg-white pl-9 pr-8 text-xs text-espresso outline-none transition placeholder:text-espresso/45 focus:border-caramel focus:ring-3 focus:ring-caramel/15"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Clear search"
              className="absolute right-1.5 top-1/2 grid size-6 -translate-y-1/2 place-items-center rounded text-espresso/45 hover:text-espresso"
            >
              <X className="size-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Lead Story Spread */}
      {leadPost && (
        <article className="mt-7 overflow-hidden rounded-xl border border-espresso/18 bg-white shadow-[5px_5px_0_0_rgba(35,26,18,0.08)]">
          <Link
            href={`/blog/${leadPost.slug}`}
            className="group grid grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]"
          >
            <div className="relative aspect-[16/10] overflow-hidden bg-latte lg:aspect-auto lg:min-h-[320px]">
              <Image
                src={leadPost.image}
                alt={leadPost.imageAlt}
                fill
                sizes="(max-width: 1024px) 100vw, 560px"
                className="object-cover transition duration-300 group-hover:scale-[1.02]"
              />
            </div>

            <div className="flex flex-col justify-between p-6 sm:p-8">
              <div>
                <div className="flex flex-wrap items-center gap-3 text-xs">
                  <span className="rounded-md border border-espresso/15 bg-[#faf7f2] px-2.5 py-0.5 font-semibold text-caramel-ink">
                    {leadPost.category}
                  </span>
                  <span className="font-mono text-[11px] text-espresso/60">
                    {formatBlogDate(leadPost.publishedAt)}
                  </span>
                  <span className="font-mono text-[11px] text-espresso/55">
                    {leadPost.readMinutes} min read
                  </span>
                </div>

                <h2 className="mt-4 font-display text-2xl font-bold leading-tight tracking-[-0.02em] text-espresso transition group-hover:text-caramel-ink sm:text-3xl">
                  {leadPost.title}
                </h2>
                <p className="mt-3 max-w-[54ch] text-sm leading-6 text-espresso/70 sm:text-[15px]">
                  {leadPost.deck}
                </p>
              </div>

              <div className="mt-6 flex items-center justify-between border-t border-espresso/12 pt-4 text-xs">
                <span className="font-medium text-espresso/70">
                  {leadPost.author}
                </span>
                <span className="inline-flex items-center gap-1.5 font-semibold text-espresso transition group-hover:text-caramel-ink">
                  Read article
                  <ArrowRight className="size-3.5 transition group-hover:translate-x-0.5" />
                </span>
              </div>
            </div>
          </Link>
        </article>
      )}

      {/* Ruled Editorial Archive List */}
      {filteredPosts.length === 0 ? (
        <div className="mt-8 rounded-xl border border-dashed border-espresso/20 bg-white/80 p-8 text-center">
          <p className="font-display text-lg font-bold text-espresso">
            No articles match your filter
          </p>
          <p className="mt-1 text-xs text-espresso/65">
            Try clearing your search keyword or switching back to all topics.
          </p>
          <button
            type="button"
            onClick={() => {
              setCategory("All");
              setQuery("");
            }}
            className="mt-4 inline-flex h-9 items-center rounded-lg bg-espresso px-4 text-xs font-semibold text-cream transition hover:bg-espresso/90"
          >
            Show all notes
          </button>
        </div>
      ) : (
        <div className={leadPost ? "mt-10" : "mt-6"}>
          {leadPost && (
            <h2 className="mb-3 font-display text-xl font-bold tracking-tight text-espresso">
              More field notes
            </h2>
          )}
          <div className="divide-y divide-espresso/12 border-y border-espresso/15 bg-white/60">
            {archivePosts.map((post) => (
              <article key={post.slug}>
                <Link
                  href={`/blog/${post.slug}`}
                  className="group grid gap-4 px-4 py-5 transition hover:bg-white sm:grid-cols-[180px_minmax(0,1fr)_auto] sm:items-center sm:gap-6 sm:px-5"
                >
                  <div className="relative aspect-[16/10] overflow-hidden rounded-lg border border-espresso/12 bg-latte sm:aspect-[4/3]">
                    <Image
                      src={post.image}
                      alt={post.imageAlt}
                      fill
                      sizes="(max-width: 640px) 100vw, 180px"
                      className="object-cover transition duration-300 group-hover:scale-[1.03]"
                    />
                  </div>

                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2.5 text-xs">
                      <span className="rounded-md border border-espresso/14 bg-[#faf7f2] px-2 py-0.5 font-semibold text-caramel-ink">
                        {post.category}
                      </span>
                      <span className="font-mono text-[11px] text-espresso/60">
                        {formatBlogDate(post.publishedAt)}
                      </span>
                      <span className="font-mono text-[11px] text-espresso/55">
                        {post.readMinutes} min read
                      </span>
                    </div>

                    <h3 className="mt-2 font-display text-lg font-bold leading-snug text-espresso transition group-hover:text-caramel-ink sm:text-xl">
                      {post.title}
                    </h3>
                    <p className="mt-1.5 line-clamp-2 max-w-[64ch] text-sm leading-6 text-espresso/70">
                      {post.deck}
                    </p>
                  </div>

                  <span className="inline-flex items-center gap-1 self-start text-xs font-semibold text-espresso/70 transition group-hover:text-caramel-ink sm:self-center">
                    Read
                    <ArrowUpRight className="size-4 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </span>
                </Link>
              </article>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
