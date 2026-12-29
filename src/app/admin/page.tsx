import { AdminConsole } from "@/components/admin/admin-console";
import { requireAdminUser } from "@/lib/auth/guards";

/**
 * Single admin control room. Provider keys, routing policy, and
 * workspace defaults all persist through the existing APIs.
 * Anonymous users go to /login; a non-admin gets 404.
 */
export default async function AdminPage() {
  await requireAdminUser();
  return <AdminConsole />;
}
