import Header from "@/components/Header";
import Hero from "@/components/Hero";
import SearchFilter from "@/components/SearchFilter";
import FeaturedEvents from "@/components/FeaturedEvents";
import EventList from "@/components/EventList";
import HowItWorks from "@/components/HowItWorks";
import StatsSection from "@/components/StatsSection";
import OrganizeEvent from "@/components/OrganizeEvent";
import Newsletter from "@/components/Newsletter";
import Footer from "@/components/Footer";

export default function Home() {
  return (
    <div className="bg-navy-dark">
      <Header />
      <main>
        <Hero />
        <SearchFilter />
        <FeaturedEvents />
        <EventList />
        <HowItWorks />
        <StatsSection />
        <OrganizeEvent />
        <Newsletter />
      </main>
      <Footer />
    </div>
  );
}