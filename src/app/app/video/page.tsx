import { redirect } from "next/navigation";

/** Video-Upload lebt jetzt im Profil. */
export default function VideoRedirectPage() {
  redirect("/app/profil#video");
}
