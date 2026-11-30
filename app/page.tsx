import { redirect } from "next/navigation";
import { dashboardHomePath } from "@/src/presentation/dashboard/workspace-routing";

export default function Home() {
  redirect(dashboardHomePath);
}
