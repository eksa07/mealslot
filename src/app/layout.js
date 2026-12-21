import "bootstrap/dist/css/bootstrap.min.css";

export const metadata = {
  title: process.env.RESTO_NAME || "MealSlot",
  description: "Sistem pemesanan makanan pre-order",
};

export default function RootLayout({ children }) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
