import BadgeCarousel from "@/components/BadgeCarousel";

export default function Home() {
  return (
    <main>
      <header>
        <h1>
          Get the
          <br />
          badge in
        </h1>
        <p className="hint">Swipe to see every colourway</p>
      </header>
      <BadgeCarousel />
    </main>
  );
}
