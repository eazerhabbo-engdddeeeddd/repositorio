import { Suspense } from "react";
import Header from "@/components/Header";
import Hero from "@/components/Hero";
import CorridasDestaque from '@/components/CorridasDestaque';
import EventList from "@/components/EventList";
import HowItWorks from "@/components/HowItWorks";
import StatsSection from "@/components/StatsSection";
import Newsletter from "@/components/Newsletter";
import Footer from "@/components/Footer";

export default function Home() {
  return (
    <div className="bg-navy-dark">
      <Header />
      <main>
        <Hero />
        <CorridasDestaque />
        <Suspense>
          <EventList />
        </Suspense>
        <HowItWorks />
        <StatsSection />
        <Newsletter />
      </main>
      <Footer />
    </div>
  );
}