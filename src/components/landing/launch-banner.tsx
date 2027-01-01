import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
export function LaunchBanner() {
  return (
    <section className="mx-auto w-full max-w-[1280px] px-4 pb-10 sm:px-6 md:px-10">
      <div className="relative isolate overflow-hidden rounded-[var(--card-radius)] bg-black px-5 py-8 md:p-12">
        <Image src="/images/studio-scene.png" alt="" fill sizes="100vw" className="-z-10 object-cover opacity-35" />
        <h2 className="lux-display max-w-lg text-3xl md:text-5xl leading-tight text-white">Make your first piece.</h2>
        <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm max-[380px]:flex-col max-[380px]:items-start">
          <Link href="/studio" className="inline-flex min-h-11 items-center rounded-full bg-signal px-6 font-medium text-on-signal transition-colors hover:bg-white">
            Open the studio
          </Link>
          <Link href="/reviews" className="inline-flex min-h-11 items-center gap-2 text-white hover:underline">
            See all reviews
            <ArrowUpRight className="size-4" aria-hidden />
          </Link>
        </div>
      </div>
    </section>
  );
}
