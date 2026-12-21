import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
export function LaunchBanner() {
  return (
    <section className="mx-auto w-full max-w-[1400px] px-6 pb-16 md:px-8">
      <div className="relative isolate overflow-hidden rounded-[28px] bg-black px-6 py-14 md:p-16">
        <Image src="/images/studio-scene.png" alt="" fill sizes="100vw" className="-z-10 object-cover opacity-35" />
        <h2 className="lux-display max-w-lg text-5xl leading-tight text-white">Make your first piece.</h2>
        <div className="mt-8 flex flex-wrap items-center gap-4">
          <Link href="/studio" className="inline-flex min-h-11 items-center rounded-full bg-signal px-6 font-medium text-on-signal transition-colors hover:bg-white">
            Open the studio
          </Link>
          <Link href="/reviews" className="inline-flex min-h-11 items-center gap-2 text-white hover:underline">
            See all reviews (demo)
            <ArrowUpRight className="size-4" aria-hidden />
          </Link>
        </div>
      </div>
    </section>
  );
}
