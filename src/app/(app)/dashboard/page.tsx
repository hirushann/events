import { redirect } from "next/navigation";
import { isPlatformAdmin } from "@/server/admin";

export default async function DashboardPage() {
  redirect((await isPlatformAdmin()) ? "/dashboard/admin" : "/dashboard/events");
}
