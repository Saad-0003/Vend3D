import { Hero } from "@/components/home/hero";
import { CollectionGrid } from "@/components/home/collection";
import { Process } from "@/components/home/process";
import { Benefits } from "@/components/home/benefits";
import { LaunchBanner } from "@/components/landing/launch-banner";

export default function HomePage() {
  return (
    <div className="home-lux">
      <Hero />
      <CollectionGrid />
      <Process />
      <Benefits />
      <LaunchBanner />
    </div>
  );
}

