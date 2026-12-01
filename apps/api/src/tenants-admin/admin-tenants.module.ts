import { Module } from "@nestjs/common";
import { AuditModule } from "../audit/audit.module.js";
import { AuthModule } from "../auth/auth.module.js";
import { ProvisioningModule } from "../provisioning/provisioning.module.js";
import { TenancyModule } from "../tenancy/tenancy.module.js";
import { EnrollmentsModule } from "../enrollments/enrollments.module.js";
import { StudentsModule } from "../students/students.module.js";
import { SupportModule } from "../support/support.module.js";
import { AdminDomainsController } from "./admin-domains.controller.js";
import { AdminDomainsService } from "./admin-domains.service.js";
import { AdminMembersController } from "./admin-members.controller.js";
import { AdminSupportController } from "./admin-support.controller.js";
import { AdminMembersService } from "./admin-members.service.js";
import { AdminTenantsController } from "./admin-tenants.controller.js";
import { AdminTenantsService } from "./admin-tenants.service.js";
import { AdminUsersController } from "./admin-users.controller.js";

@Module({
  imports: [AuthModule, AuditModule, TenancyModule, ProvisioningModule, StudentsModule, SupportModule, EnrollmentsModule],
  controllers: [AdminTenantsController, AdminUsersController, AdminMembersController, AdminDomainsController, AdminSupportController],
  providers: [AdminTenantsService, AdminMembersService, AdminDomainsService],
  exports: [AdminTenantsService],
})
export class AdminTenantsModule {}
