// /studio/essays (spec 3.1) is the essay list, which lives at /studio.
import { redirect } from "next/navigation";

export default function EssaysPage() {
  redirect("/studio");
}
