import { Navigate } from "react-router-dom";
import { useSignIn, useUser } from "@clerk/clerk-react";

export default function Login() {
  const { isSignedIn, isLoaded } = useUser();
  const { signIn } = useSignIn();

  if (!isLoaded) return null;
  if (isSignedIn) return <Navigate to="/" replace />;

  function continueWithGoogle() {
    signIn.authenticateWithRedirect({
      strategy: "oauth_google",
      redirectUrl: "/sso-callback",
      redirectUrlComplete: "/",
    });
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50">
      <div className="w-full max-w-sm rounded-xl bg-white p-8 text-center shadow">
        <h1 className="mb-2 text-2xl font-semibold text-slate-900">Astriq</h1>
        <p className="mb-6 text-sm text-slate-500">
          Your AI-powered study OS. Sign in to continue.
        </p>
        <button
          onClick={continueWithGoogle}
          className="w-full rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700"
        >
          Continue with Google
        </button>
      </div>
    </div>
  );
}
