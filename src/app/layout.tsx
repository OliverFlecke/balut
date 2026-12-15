import type { Metadata } from "next";
import type { PropsWithChildren } from "react";
import ClientLayout from "@/app/ClientLayout";
import "@/app/globals.css";

export const metadata: Metadata = {
	title: "Balut app",
	description: "Balut game",
	icons: { icon: "/favicon.ico", apple: "/logo192.png" },
	manifest: "/manifest.json",
};

export default function RootLayout({ children }: PropsWithChildren) {
	return (
		<html lang="en">
			<body>
				<ClientLayout>{children}</ClientLayout>
			</body>
		</html>
	);
}
