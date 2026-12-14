import { buildAccount } from "@/lib/account-server";
import { Navbar } from "./Navbar";

/** Header global: status login sudah benar sejak HTML pertama (tanpa kedip "Masuk"). */
export async function SiteHeader() {
  const account = await buildAccount();
  return <Navbar initialAccount={account} />;
}
