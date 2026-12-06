import { ButtonLink } from "@/components/ui/button";
import { Logo } from "@/components/store/shell";

export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-8 px-gutter py-section text-center">
      <Logo className="w-24" />
      <h1 className="display text-[28vw] sm:text-[14rem]">404</h1>
      <p className="max-w-sm font-serif text-2xl italic">This page dropped and sold out. Or it never existed.</p>
      <div className="flex flex-wrap justify-center gap-3">
        <ButtonLink href="/shop">Shop all</ButtonLink>
        <ButtonLink href="/" variant="outline">
          Home
        </ButtonLink>
      </div>
    </main>
  );
}
