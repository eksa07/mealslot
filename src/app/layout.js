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
        {children}
      </body>
    </html>
  );
}
