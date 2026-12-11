import type { Metadata } from 'next';
import { Atkinson_Hyperlegible } from 'next/font/google';
import './globals.css';
import { Providers } from './providers'; // 1. Importe o provedor

const atkinson = Atkinson_Hyperlegible({ subsets: ['latin'], weight: ['400', '700'], variable: '--font-atkinson', display: 'swap' });

export const metadata: Metadata = {
  title: 'Chat Request',
  description: 'Sistema de gerenciamento de requerimentos',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-br">
      <body className={atkinson.variable}>
        <Providers>
          <nav aria-label="Acessibilidade" className="sr-only">
            <a className="skip-link" href="#conteudo-principal">Pular para o conteúdo principal</a>
          </nav>
          {children}
        </Providers>
      </body>
    </html>
  );
}
