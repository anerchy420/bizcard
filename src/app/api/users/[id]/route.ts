import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { requireAdminSession } from "@/lib/requireAdmin";
import { userUpdateSchema } from "@/lib/validation/user";

type Params = { params: { id: string } };

async function countAdmins(excludeId?: string): Promise<number> {
  return prisma.user.count({
    where: { role: "ADMIN", ...(excludeId ? { id: { not: excludeId } } : {}) },
  });
}

export async function PATCH(req: NextRequest, { params }: Params) {
  const guard = await requireAdminSession();
  if (guard.status === "unauthenticated") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (guard.status === "forbidden") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const parsed = userUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }
  const { role, password } = parsed.data;

  if (role === "MEMBER") {
    // 最後の1人のADMINをMEMBERに降格させることは禁止（管理者不在を防ぐ）
    const remainingAdmins = await countAdmins(params.id);
    const target = await prisma.user.findUnique({ where: { id: params.id } });
    if (target?.role === "ADMIN" && remainingAdmins === 0) {
      return NextResponse.json({ error: "最後の管理者を降格させることはできません" }, { status: 400 });
    }
  }

  const data: { role?: "ADMIN" | "MEMBER"; passwordHash?: string } = {};
  if (role) data.role = role;
  if (password) data.passwordHash = await bcrypt.hash(password, 12);

  const user = await prisma.user.update({
    where: { id: params.id },
    data,
    select: { id: true, email: true, name: true, role: true, createdAt: true },
  });

  return NextResponse.json(user);
}

export async function DELETE(_req: NextRequest, { params }: Params) {
  const guard = await requireAdminSession();
  if (guard.status === "unauthenticated") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (guard.status === "forbidden") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  if (guard.session.user.id === params.id) {
    return NextResponse.json({ error: "自分自身は削除できません" }, { status: 400 });
  }

  const target = await prisma.user.findUnique({ where: { id: params.id } });
  if (target?.role === "ADMIN") {
    const remainingAdmins = await countAdmins(params.id);
    if (remainingAdmins === 0) {
      return NextResponse.json({ error: "最後の管理者は削除できません" }, { status: 400 });
    }
  }

  // MailAccountはuserIdにON DELETE RESTRICTが設定されているため、先に削除しておく
  await prisma.mailAccount.deleteMany({ where: { userId: params.id } });
  await prisma.user.delete({ where: { id: params.id } });
  return NextResponse.json({ ok: true });
}
