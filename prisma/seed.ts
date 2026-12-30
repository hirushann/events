import { randomBytes } from "node:crypto";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import bcrypt from "bcryptjs";
import { PrismaClient } from "../src/generated/prisma/client";
import { designSchema } from "../src/lib/design/schema";
import { DEFAULT_GUEST_PAGE } from "../src/lib/guest-page";
import { STARTER_TEMPLATES } from "./templates";

const db = new PrismaClient({ adapter: new PrismaMariaDb(process.env.DATABASE_URL!) });

const SLUG = "demo-wedding";
// Local demo login. Printed at the end of the seed; never use these on a shared or production database.
const DEMO_EMAIL = "dev@example.com";
const DEMO_PASSWORD = "demo-wedding-2027";

const FAMILIES = [
  "Perera", "Fernando", "de Silva", "Jayasinghe", "Wickramasinghe", "Bandara", "Rajapaksa",
  "Gunawardena", "Senanayake", "Dissanayake", "Herath", "Karunaratne", "Wijesinghe", "Ranasinghe",
  "Abeysekera", "Samarasinghe", "Kumarasinghe", "Pathirana", "Liyanage", "Rathnayake",
];
const FIRST = ["Nimal", "Kamala", "Sunil", "Chamari", "Ruwan", "Dilani", "Kasun", "Ishara"];

async function main() {
  // The list in templates.ts is the whole catalogue: older templates go (designs made from them are kept, unlinked).
  await db.template.deleteMany({ where: { key: { notIn: STARTER_TEMPLATES.map((t) => t.key) } } });
  for (const [sortOrder, { key, design, ...template }] of STARTER_TEMPLATES.entries()) {
    const data = { ...template, design: designSchema.parse(design), sortOrder };
    // isActive only when new: re-seeding must not bring back a template the admin has hidden (Admin → Templates).
    await db.template.upsert({ where: { key }, update: data, create: { key, ...data, isActive: true } });
  }

  // Production: `TEMPLATES_ONLY=1 npx prisma db seed` adds the templates without the demo login and event.
  if (process.env.TEMPLATES_ONLY) return;

  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 12);
  const user = await db.user.upsert({
    where: { email: DEMO_EMAIL },
    update: { passwordHash },
    create: { email: DEMO_EMAIL, name: "Dev Host", passwordHash },
  });

  // Re-runnable: cascades remove everything under the old demo event.
  await db.event.deleteMany({ where: { slug: SLUG } });

  const event = await db.event.create({
    data: {
      type: "WEDDING",
      ceremony: "poruwa",
      slug: SLUG,
      title: "Amaya & Dinuk",
      honorees: ["Amaya", "Dinuk"],
      languages: ["en", "si"],
      status: "PUBLISHED",
      rsvpDeadline: new Date("2027-01-31T18:29:00Z"), // 23:59 on 31 Jan 2027 in Colombo
      reminderDays: [14, 7, 2],
      page: {
        ...DEFAULT_GUEST_PAGE,
        welcome: "With joy in our hearts, we invite you to celebrate our wedding with our families.",
        dressCode: "Pastel colours are welcome.",
        faq: [
          { q: "Is there parking?", a: "Yes, free parking is available at the hotel." },
          { q: "Can I bring my children?", a: "Of course — children are very welcome." },
        ],
        contact: { name: "Nadeesha (bride's sister)", phone: "077 123 4567", whatsapp: true, email: "" },
      },
      designs: {
        create: {
          format: "card",
          name: STARTER_TEMPLATES[0].name,
          // Linked to its template, so the guest page offers "Love this design?" like a real event would.
          template: { connect: { key: STARTER_TEMPLATES[0].key } },
          design: { version: 2, pages: [designSchema.parse(STARTER_TEMPLATES[0].design)] },
        },
      },
      members: { create: { userId: user.id, role: "OWNER", side: "bride" } },
    },
  });

  const [poruwa, reception, homecoming] = await Promise.all(
    [
      { name: "Poruwa ceremony", startsAt: "2027-02-14T04:30:00Z", auspiciousAt: "2027-02-14T04:47:00Z", venueName: "Cinnamon Grand, Colombo", dressCode: "Traditional" },
      { name: "Reception", startsAt: "2027-02-14T13:00:00Z", venueName: "Cinnamon Grand, Colombo", dressCode: "Formal" },
      { name: "Homecoming", startsAt: "2027-02-16T12:30:00Z", venueName: "Earl's Regency, Kandy", dressCode: "Smart casual" },
    ].map(({ startsAt, auspiciousAt, ...f }, sortOrder) =>
      db.function.create({
        data: {
          ...f,
          eventId: event.id,
          sortOrder,
          startsAt: new Date(startsAt),
          auspiciousAt: auspiciousAt ? new Date(auspiciousAt) : null,
        },
      }),
    ),
  );

  await db.question.createMany({
    data: [
      { eventId: event.id, functionId: reception.id, label: "Meal preference", type: "SINGLE_CHOICE", options: ["Vegetarian", "Chicken", "Fish"], required: true, sortOrder: 0 },
      { eventId: event.id, label: "Any song you'd love to hear?", type: "TEXT", required: false, sortOrder: 1 },
    ],
  });

  for (const [i, family] of FAMILIES.entries()) {
    const size = (i % 4) + 1;
    const functionIds = [poruwa.id, reception.id, ...(i % 3 === 0 ? [homecoming.id] : [])];
    const household = await db.household.create({
      data: {
        eventId: event.id,
        name: `${family} family`,
        inviteToken: randomBytes(24).toString("base64url"),
        seatCap: size,
        side: i % 2 ? "groom" : "bride",
        phone: `+9477${String(1000000 + i).padStart(7, "0")}`,
        // example.com never delivers; locally emails are only logged (src/server/email.ts).
        email: i % 3 === 0 ? null : `${family.toLowerCase().replace(/\W+/g, "")}@example.com`,
        invitations: { create: functionIds.map((functionId) => ({ functionId })) },
        guests: {
          create: Array.from({ length: size }, (_, g) => ({
            name: `${FIRST[(i + g) % FIRST.length]} ${family}`,
            isChild: g >= 2,
            sortOrder: g,
          })),
        },
      },
      include: { guests: true },
    });

    // First 6 households have replied.
    if (i < 6) {
      await db.rSVP.createMany({
        data: household.guests.flatMap((guest) =>
          functionIds.map((functionId) => ({
            guestId: guest.id,
            functionId,
            status: i === 4 ? "DECLINED" : i === 5 ? "MAYBE" : "ATTENDING",
            respondedAt: new Date(),
          })),
        ),
      });
    }
  }
}

main()
  .then(() => process.env.TEMPLATES_ONLY || console.log(`\nDemo login: ${DEMO_EMAIL} / ${DEMO_PASSWORD}  (http://localhost:3000/login)\n`))
  .finally(() => db.$disconnect());
