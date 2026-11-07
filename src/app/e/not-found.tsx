// Shown for unknown or deleted events, in all three languages since we don't know the guest's.
export default function GuestNotFound() {
  return (
    <main className="mx-auto grid min-h-dvh max-w-md place-content-center gap-2 p-6 text-center">
      <h1 className="text-xl font-semibold">This invitation isn&apos;t available</h1>
      <p lang="si">මෙම ආරාධනාව ලබා ගත නොහැක</p>
      <p lang="ta">இந்த அழைப்பிதழ் கிடைக்கவில்லை</p>
    </main>
  );
}
