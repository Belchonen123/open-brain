import Link from "next/link";

export const metadata = {
  title: "Page not found",
};

export default function NotFound() {
  return (
    <div className="mx-auto flex w-full max-w-xl flex-1 flex-col items-start justify-center gap-4 px-6 py-24">
      <p className="text-sm font-medium text-muted-foreground">404</p>
      <h1 className="text-3xl font-semibold tracking-tight">
        That page is not here.
      </h1>
      <p className="leading-7 text-muted-foreground">
        The address may be mistyped, or the page may have moved. The live demo
        and everything else is on the home page.
      </p>
      <Link
        href="/"
        className="inline-flex items-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:brightness-110"
      >
        Back to Open Brain
      </Link>
    </div>
  );
}
