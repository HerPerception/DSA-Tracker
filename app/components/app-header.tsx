import Link from "next/link";
import { signOutAction } from "@/app/actions/auth";

export function AppHeader() {
  return (
    <header className="app-header">
      <Link className="brand-link" href="/">DSA Practice Tracker</Link>
      <nav aria-label="Account" className="account-actions">
        <Link className="account-link" href="/account/password">Change password</Link>
        <form action={signOutAction}>
          <button className="sign-out-button" type="submit">Sign out</button>
        </form>
      </nav>
    </header>
  );
}
