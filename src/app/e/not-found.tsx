import Link from "next/link";
import { Notice } from "./notice";

// Shown for unknown or deleted events, in all three languages since we don't know the guest's.
export default function GuestNotFound() {
  return (
    <Notice title="This invitation isn't available">
      <p>Please check the link, or ask the hosts to send it to you again.</p>
      <div lang="si" className="grid gap-1">
        <p className="font-semibold">මෙම ආරාධනාව ලබා ගත නොහැක</p>
        <p className="text-sm text-muted-foreground">කරුණාකර සබැඳිය නැවත පරීක්ෂා කරන්න, නැතහොත් එය නැවත එවන ලෙස සත්කාරකයින්ගෙන් ඉල්ලන්න.</p>
      </div>
      <div lang="ta" className="grid gap-1">
        <p className="font-semibold">இந்த அழைப்பிதழ் கிடைக்கவில்லை</p>
        <p className="text-sm text-muted-foreground">இணைப்பைச் சரிபார்க்கவும், அல்லது அதை மீண்டும் அனுப்புமாறு விருந்தோம்புநர்களிடம் கேளுங்கள்.</p>
      </div>
      <Link href="/" className="btn btn-secondary h-auto min-h-11 px-5 text-sm">
        Lotus &amp; Lamp
      </Link>
    </Notice>
  );
}
