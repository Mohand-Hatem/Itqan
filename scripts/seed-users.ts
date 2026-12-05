import { auth } from "@itqan/auth";
import { systemPrisma } from "@itqan/database";

async function hashPassword(password: string): Promise<string> {
  const ctx = await auth.$context;
  return ctx.password.hash(password);
}

export async function createOrUpdateUser({
  email,
  name,
  password,
  isSuperAdmin = false,
  tenantSlug,
  role,
}: {
  email: string;
  name: string;
  password: string;
  isSuperAdmin?: boolean;
  tenantSlug?: string;
  role?: "teacher" | "assistant" | "student";
}) {
  const normalizedEmail = email.trim().toLowerCase();
  const hashedPassword = await hashPassword(password);

  let user = await systemPrisma.user.findUnique({
    where: { email: normalizedEmail },
  });

  if (!user) {
    user = await systemPrisma.user.create({
      data: {
        email: normalizedEmail,
        name,
        emailVerified: true,
        twoFactorEnabled: true, // Enables MFA flag so API guards don't block staff with MFA_ENROLMENT_REQUIRED in dev
        isSuperAdmin,
      },
    });

    await systemPrisma.account.create({
      data: {
        userId: user.id,
        accountId: user.id,
        providerId: "credential",
        password: hashedPassword,
      },
    });
    console.log(`[+] Created user: ${normalizedEmail} (${name})`);
  } else {
    user = await systemPrisma.user.update({
      where: { id: user.id },
      data: {
        name,
        emailVerified: true,
        twoFactorEnabled: true,
        isSuperAdmin: isSuperAdmin || user.isSuperAdmin,
      },
    });

    const account = await systemPrisma.account.findFirst({
      where: { userId: user.id, providerId: "credential" },
    });
    if (account) {
      await systemPrisma.account.update({
        where: { id: account.id },
        data: { password: hashedPassword },
      });
    } else {
      await systemPrisma.account.create({
        data: {
          userId: user.id,
          accountId: user.id,
          providerId: "credential",
          password: hashedPassword,
        },
      });
    }
    console.log(`[*] Updated existing user: ${normalizedEmail}`);
  }

  // If a tenant & role are specified, ensure membership
  if (tenantSlug && role) {
    const slug = tenantSlug.trim().toLowerCase();
    let tenant = await systemPrisma.tenant.findUnique({
      where: { slug },
    });

    if (!tenant) {
      tenant = await systemPrisma.tenant.create({
        data: {
          slug,
          name: `${slug.charAt(0).toUpperCase() + slug.slice(1)} Academy`,
          status: "active",
        },
      });
      console.log(`[+] Created tenant: "${slug}"`);
    }

    const membership = await systemPrisma.membership.findUnique({
      where: {
        tenantId_userId: {
          tenantId: tenant.id,
          userId: user.id,
        },
      },
    });

    if (!membership) {
      await systemPrisma.membership.create({
        data: {
          tenantId: tenant.id,
          userId: user.id,
          role,
          status: "active",
        },
      });
      console.log(`[+] Linked user to tenant "${slug}" as ${role}`);
    } else if (membership.role !== role) {
      await systemPrisma.membership.update({
        where: { id: membership.id },
        data: { role, status: "active" },
      });
      console.log(`[*] Updated role on tenant "${slug}" to ${role}`);
    }
  }

  return user;
}

async function main() {
  const args = process.argv.slice(2);

  // Parse simple CLI flags
  const getArg = (flag: string) => {
    const idx = args.indexOf(flag);
    return idx !== -1 && args[idx + 1] ? args[idx + 1] : undefined;
  };

  const role = getArg("--role"); // "superadmin" | "teacher"
  const email = getArg("--email");
  const password = getArg("--password");
  const name = getArg("--name");
  const tenant = getArg("--tenant") || "demo";

  if (role === "superadmin" && email && password) {
    await createOrUpdateUser({
      email,
      name: name || "Super Admin",
      password,
      isSuperAdmin: true,
    });
    console.log("\nSuper Admin created successfully!");
    return;
  }

  if (role === "teacher" && email && password) {
    await createOrUpdateUser({
      email,
      name: name || "Teacher",
      password,
      tenantSlug: tenant,
      role: "teacher",
    });
    console.log(`\nTeacher created successfully for tenant "${tenant}"!`);
    return;
  }

  // Default: Seed both default Super Admin and Teacher accounts
  console.log("Seeding default Super Admin and Teacher accounts...\n");

  await createOrUpdateUser({
    email: "admin@itqan.local",
    name: "Platform Super Admin",
    password: "AdminPassword123!",
    isSuperAdmin: true,
  });

  await createOrUpdateUser({
    email: "teacher@demo.local",
    name: "Ustaz Ahmed",
    password: "TeacherPassword123!",
    tenantSlug: "demo",
    role: "teacher",
  });

  console.log(`
======================================================
  Accounts Seeded Successfully!
======================================================
Super Admin:
  Email:    admin@itqan.local
  Password: AdminPassword123!
  Role:     isSuperAdmin: true (Global Platform Admin)
  Host:     admin.localhost:4000 (or admin.localhost:8080)

Teacher:
  Email:    teacher@demo.local
  Password: TeacherPassword123!
  Role:     teacher in tenant "demo"
  Host:     demo.localhost:4000 (or demo.localhost:8080)

Sign-in endpoint:
  POST /api/auth/sign-in/email
  Body: { "email": "...", "password": "..." }
======================================================
`);
}

main()
  .catch((err) => {
    console.error("Error creating users:", err);
    process.exit(1);
  })
  .finally(async () => {
    await systemPrisma.$disconnect();
  });
