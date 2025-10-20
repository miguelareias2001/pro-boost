export async function GET() {
	const htmlContent = `73921533`;

	return new Response(htmlContent, {
		status: 200,
		headers: {
			"Content-Type": "text/plain; charset=utf-8",
			"Cache-Control": "public, max-age=31536000",
		},
	});
}
