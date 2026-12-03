import { createServerSupabaseClient } from "@/lib/supabase";
import { PageHeader } from "@/components/admin/ui";
import ContactsClient, { type Contact } from "./ContactsClient";

export const dynamic = "force-dynamic";

async function getContacts(): Promise<Contact[]> {
  const supabase = await createServerSupabaseClient();
  const { data } = await supabase
    .from("contacts")
    .select("id, name, email, subject, message, status, submitted_at")
    .order("submitted_at", { ascending: false });
  return (data as Contact[]) ?? [];
}

export default async function ContactsPage() {
  const contacts = await getContacts();
  const unread = contacts.filter((c) => c.status === "unread").length;

  return (
    <div>
      <PageHeader
        title="Contact Messages"
        subtitle={unread > 0 ? `${unread} unread message${unread > 1 ? "s" : ""}` : "All messages read"}
      />
      <ContactsClient initial={contacts} />
    </div>
  );
}
