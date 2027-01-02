import { Trans } from "@lingui/react/macro";
import { cn } from "@reactive-resume/utils/style";

type Props = React.ComponentProps<"div">;

export function Copyright({ className, ...props }: Props) {
	return (
		<div className={cn("text-muted-foreground/80 text-xs leading-relaxed", className)} {...props}>
			<p>
				<Trans>
					Licensed under{" "}
					<a
						href="https://github.com/yysam123456/craftisle-resume/blob/main/LICENSE"
						target="_blank"
						rel="noopener noreferrer"
						className="font-medium underline underline-offset-2"
					>
						MIT
					</a>
					.
				</Trans>
			</p>

			<p>
				<Trans comment="Tagline shown in app footer/about area">By the community, for the community.</Trans>
			</p>

				<p>
				<Trans>
					A passion project by the Craftisle team.
				</Trans>
			</p>

			<p>
				<a
					href="https://craftisle.com/?utm_source=resume&utm_medium=footer"
					target="_blank"
					rel="noopener noreferrer"
					className="font-medium underline underline-offset-2"
				>
					More free tools on Craftisle
				</a>
			</p>

			<p className="mt-4">
				<Trans comment="App version label in footer; includes semantic version variable">
					Craftisle Resume v{__APP_VERSION__}
				</Trans>
			</p>
		</div>
	);
}
