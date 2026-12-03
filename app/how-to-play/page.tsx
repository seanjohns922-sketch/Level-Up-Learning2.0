import HowToPlay from "@/components/student/HowToPlay";

export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  // Straight after the intro film, "Let's go!" carries on to /home, which opens their pre-test.
  const { next } = await searchParams;
  return <HowToPlay afterIntro={next === "home"} />;
}
