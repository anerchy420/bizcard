import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { ContactForm } from "@/components/contacts/ContactForm";
import type { ContactDto } from "@/types/contact";

export const dynamic = "force-dynamic";

export default async function EditContactPage({ params }: { params: { id: string } }) {
  const contact = await prisma.contact.findUnique({
    where: { id: params.id },
    include: {
      company: true,
      tags: { include: { tag: true } },
    },
  });

  if (!contact) notFound();

  // サーバーコンポーネント → クライアントコンポーネントへ渡すため
  // Date型はシリアライズ可能な文字列に変換しておく。
  const dto: ContactDto = {
    ...contact,
    createdAt: contact.createdAt.toISOString(),
    updatedAt: contact.updatedAt.toISOString(),
    nextActionDate: contact.nextActionDate ? contact.nextActionDate.toISOString() : null,
  };

  return (
    <div>
      <h1 className="text-xl font-bold mb-6">連絡先の編集</h1>
      <ContactForm initial={dto} />
    </div>
  );
}
