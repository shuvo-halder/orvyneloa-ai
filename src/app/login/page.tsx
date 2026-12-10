import { LoginForm } from "@/components/auth/login-form";

export default function LoginPage() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col items-start justify-center gap-6 px-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold tracking-tight">Sign in to ModelNest</h1>
        <p className="text-sm text-muted-foreground">All your AI models. One workspace.</p>
      </div>
      <LoginForm />
    </main>
  );
}
