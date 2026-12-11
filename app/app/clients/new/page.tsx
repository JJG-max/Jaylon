import { ContactForm } from "@/components/contact-form";
import { PageTitle } from "@/components/ui";

export const metadata = { title: "New client" };

export default function NewClientPage() {
  return (
    <div>
      <PageTitle title="New client" />
      <ContactForm />
    </div>
  );
}
