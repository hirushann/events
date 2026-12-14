import Link from "next/link";
import { Notice } from "./notice";

// Shown for unknown or deleted events, in all three languages since we don't know the guest's.
export default function GuestNotFound() {
  return (
    <Notice title="This invitation isn't available">
      <p>Please check the link, or ask the hosts to send it to you again.</p>
      <div lang="si" className="grid gap-1">
        <p className="font-semibold">මෙම ආරාධනාව ලබා ගත නොහැක</p>
        <p className="text-sm text-stone">කරුණාකර සබැඳිය නැවත පරීක්ෂා කරන්න, නැතහොත් එය නැවත එවන ලෙස සත්කාරකයින්ගෙන් ඉල්ලන්න.</p>
      </div>
      <div lang="ta" className="grid gap-1">
        <p className="font-semibold">இந்த அழைப்பிதழ் கிடைக்கவில்லை</p>
        <p className="text-sm text-stone">இணைப்பைச் சரிபார்க்கவும், அல்லது அதை மீண்டும் அனுப்புமாறு விருந்தோம்புநர்களிடம் கேளுங்கள்.</p>
      </div>
      <Link href="/" className="inline-flex min-h-11 items-center rounded-full border border-ceylon/25 px-5 text-sm font-medium text-ceylon">
        Lotus &amp; Lamp
      </Link>
    </Notice>
  );
}
