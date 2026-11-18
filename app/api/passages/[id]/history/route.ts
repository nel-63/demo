import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { buildHistory } from "@/lib/passage-history";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ message: "Connexion requise." }, { status: 401 });
  // L'historique des modifications est réservé à l'administrateur : ni les régisseurs
  // ni les utilisateurs maritimes ne peuvent le consulter.
  if (user.role !== "ADMIN") {
    return NextResponse.json({ message: "Accès réservé à l'administrateur." }, { status: 403 });
  }

  const { id } = await context.params;
  const revisions = await prisma.recordRevision.findMany({
    where: { entityType: "Passage", entityId: id },
    orderBy: { version: "desc" },
    select: {
      id: true, version: true, action: true, snapshot: true, createdAt: true,
      actor: { select: { firstName: true, lastName: true } },
    },
  });
  // Les instantanés bruts ne quittent pas le serveur : on renvoie un historique lisible.
  return NextResponse.json({
    entries: buildHistory(
      revisions.map((revision) => ({ ...revision, createdAt: revision.createdAt.toISOString() })),
    ),
  });
}
