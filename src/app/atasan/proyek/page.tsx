import { AppHeader } from "@/components/layout/AppHeader";
import { AppSidebar } from "@/components/layout/AppSidebar";
import { RolePageGuard } from "@/components/auth/RolePageGuard";
import { ProjectManagementPage } from "@/components/admin/ProjectManagementPage";

export default function AtasanProjectPage() {
  return (
    <RolePageGuard access="project">
      <main className="min-h-screen bg-surface text-ink">
        <div className="flex min-h-screen w-full">
          <AppSidebar activeItem="proyek" />
          <section className="min-w-0 flex-1">
            <AppHeader />
            <ProjectManagementPage audience="atasan" />
          </section>
        </div>
      </main>
    </RolePageGuard>
  );
}
