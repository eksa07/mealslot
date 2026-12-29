import "bootstrap/dist/css/bootstrap.min.css";
import Navbar from "@/components/Navbar";
import { getRestaurant } from "@/lib/services/restaurant";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  const restaurant = await getRestaurant();
  return { title: restaurant.name, description: "Sistem pemesanan makanan pre-order" };
}

export default function RootLayout({ children }) {
  return (
    <html lang="id">
      <body>
        <Navbar />
        {process.env.MEALSLOT_DEMO === "yes" && (
          <div role="note" className="text-center bg-warning-subtle text-dark py-2 px-3 small">
            Demo UAS · Pembayaran simulasi. Gunakan data fiktif, termasuk alamat dan kontak.
          </div>
        )}
        {children}
      </body>
    </html>
  );
}
