cd "C:\Users\ASUS\GitHub\AinyaKak\pethron"
npx opennextjs-cloudflare build
npx wrangler pages deploy .open-next/assets --project-name=pethron
