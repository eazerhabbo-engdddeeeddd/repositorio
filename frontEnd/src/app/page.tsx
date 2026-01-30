import Hero from "@/components/Hero";
import SearchFilter from "@/components/SearchFilter";
import EventList from "@/components/EventList";
import Header from "@/components/Header";
import Footer from "@/components/Footer";

export default function Home() {
  return (
    <>
      <Header />
      <main className="min-h-screen">
        <Hero />
        <SearchFilter />
        <EventList />
      </main>
      <Footer />
    </>
  );
}
