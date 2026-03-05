import { Suspense } from "react";
import Header from "@/components/Header";
import Hero from "@/components/Hero";
import EventList from "@/components/EventList";
import HowItWorks from "@/components/HowItWorks";
import StatsSection from "@/components/StatsSection";
import Newsletter from "@/components/Newsletter";
import Footer from "@/components/Footer";

export default function Home() {
  return (
    <div className="bg-slate-50 min-h-screen text-slate-900 font-sans">
      <Header />
      <main>
        <Hero />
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