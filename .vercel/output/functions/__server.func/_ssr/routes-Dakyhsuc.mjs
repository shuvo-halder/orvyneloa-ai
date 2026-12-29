import { r as __toESM } from "../_runtime.mjs";
import { v as Link } from "../_libs/@tanstack/react-router+[...].mjs";
import { a as SlidersHorizontal, c as RefreshCw, d as Menu, h as ArrowUp, i as Square, l as Plus, m as Check, o as Settings, p as Copy, r as Trash2, s as Search, t as X, u as Pencil } from "../_libs/lucide-react.mjs";
import { n as require_react } from "../_libs/@radix-ui/react-compose-refs+[...].mjs";
import { n as require_jsx_runtime } from "../_libs/radix-ui__react-context+react.mjs";
import { a as visibleModels, i as resolveModel, r as defaultControls, s as previewPathPrefix } from "./router-D0g9WQk-.mjs";
import { n as useChatStore, t as activeThread } from "./chat-store-BmdOvJbi.mjs";
import { t as formatDistanceToNow } from "../_libs/date-fns.mjs";
import { a as DialogOverlay, i as DialogDescription, n as DialogClose, o as DialogPortal, r as DialogContent, s as DialogTitle, t as Dialog } from "../_libs/@radix-ui/react-dialog+[...].mjs";
// node_modules/.nitro/vite/services/ssr/assets/routes-Dakyhsuc.js
var import_react = /* @__PURE__ */ __toESM(require_react());
var import_jsx_runtime = require_jsx_runtime();
function Composer({ value, onChange, onSend, onStop, streaming, error }) {
	const field = (0, import_react.useRef)(null);
	(0, import_react.useEffect)(() => {
		const node = field.current;
		if (!node) return;
		node.style.height = "0px";
		node.style.height = `${Math.min(node.scrollHeight, 180)}px`;
	}, [value]);
	const canSend = value.trim().length > 0 && !streaming;
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "relative px-4 pb-4",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "thread-fade pointer-events-none absolute inset-x-0 -top-8 h-8" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
			className: "mx-auto w-full max-w-2xl rounded-xl border border-line bg-elevated p-2",
			onSubmit: (event) => {
				event.preventDefault();
				if (streaming) onStop();
				else onSend();
			},
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
					className: "sr-only",
					htmlFor: "composer",
					children: "Message"
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("textarea", {
					id: "composer",
					ref: field,
					rows: 1,
					value,
					placeholder: "Message Orvyneloa",
					className: "max-h-44 w-full resize-none bg-transparent px-3 py-2 text-base leading-relaxed outline-none placeholder:text-faint",
					onChange: (event) => onChange(event.target.value),
					onKeyDown: (event) => {
						if (event.key === "Enter" && !event.shiftKey) {
							event.preventDefault();
							if (!streaming) onSend();
						}
					}
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-center justify-between gap-3 px-2 pt-1 pb-1",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: `min-w-0 truncate text-xs ${error ? "text-danger" : "text-faint"}`,
						children: error ?? "Enter to send. Shift+Enter for a new line."
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "submit",
						disabled: !streaming && !canSend,
						"aria-label": streaming ? "Stop reply" : "Send message",
						className: "inline-flex size-10 shrink-0 items-center justify-center rounded-pill bg-accent text-accent-fg disabled:opacity-40",
						children: streaming ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Square, { className: "size-3.5 fill-current" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ArrowUp, { className: "size-4" })
					})]
				})
			]
		})]
	});
}
function ModelList({ onPick }) {
	const modelId = useChatStore((state) => state.modelId);
	const controls = useChatStore((state) => state.controls) ?? defaultControls();
	const setModel = useChatStore((state) => state.setModel);
	const models = visibleModels(controls, modelId);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("ul", {
		className: "space-y-2",
		children: models.map((model) => {
			const resolved = resolveModel(model.id, controls);
			const selected = model.id === modelId;
			return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("li", { children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
				type: "button",
				"aria-pressed": selected,
				onClick: () => {
					setModel(model.id);
					onPick?.();
				},
				className: `flex w-full items-center gap-3 rounded-md border px-3 py-3 text-left ${selected ? "border-line-strong bg-elevated" : "border-line bg-transparent hover:bg-elevated"}`,
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
						className: `size-2 shrink-0 rounded-pill ${resolved.connected ? "bg-ok" : "bg-line-strong"}`,
						"aria-hidden": "true"
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
						className: "min-w-0 flex-1",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "block text-sm font-medium",
							children: resolved.name
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "block text-xs text-faint",
							children: resolved.provider
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
						className: "text-xs text-muted",
						children: resolved.connected ? "Live" : "Locked"
					})
				]
			}) }, model.id);
		})
	});
}
function Sidebar({ onNavigate }) {
	const conversations = useChatStore((state) => state.conversations);
	const activeId = useChatStore((state) => state.activeId);
	const newThread = useChatStore((state) => state.newThread);
	const select = useChatStore((state) => state.select);
	const remove = useChatStore((state) => state.remove);
	const [query, setQuery] = (0, import_react.useState)("");
	const threads = (0, import_react.useMemo)(() => {
		const needle = query.trim().toLowerCase();
		return [...conversations].filter((thread) => {
			if (!needle) return true;
			if (thread.title.toLowerCase().includes(needle)) return true;
			return thread.messages.some((message) => message.content.toLowerCase().includes(needle));
		}).sort((a, b) => b.updatedAt - a.updatedAt);
	}, [conversations, query]);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "flex h-full w-full flex-col",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "px-4 pt-5 pb-4",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "text-xs font-medium tracking-widest text-faint uppercase",
					children: "Workspace"
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", {
					className: "mt-1 font-serif text-3xl tracking-tight text-balance",
					children: "Orvyneloa"
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "px-3",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
					type: "button",
					className: "flex h-11 w-full items-center justify-center gap-2 rounded-md border border-line-strong bg-elevated text-sm font-medium hover:bg-subtle",
					onClick: () => {
						newThread();
						onNavigate?.();
					},
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Plus, { className: "size-4" }), "New thread"]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
					className: "mt-3 flex h-11 items-center gap-2 rounded-md border border-line bg-elevated px-3",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Search, { className: "size-4 shrink-0 text-faint" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
						value: query,
						onChange: (event) => setQuery(event.target.value),
						placeholder: "Search threads",
						className: "w-full bg-transparent text-sm outline-none placeholder:text-faint",
						"aria-label": "Search threads"
					})]
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "mt-4 min-h-0 flex-1 overflow-y-auto px-2 pb-4",
				children: threads.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "px-2 py-6 text-sm text-muted",
					children: "No threads match."
				}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("ul", {
					className: "space-y-1",
					children: threads.map((thread) => {
						const active = thread.id === activeId;
						return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("li", { children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: `group flex items-stretch rounded-md ${active ? "bg-subtle" : "hover:bg-subtle"}`,
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								className: "min-w-0 flex-1 px-3 py-2.5 text-left",
								onClick: () => {
									select(thread.id);
									onNavigate?.();
								},
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "block truncate text-sm font-medium",
									children: thread.title
								}), thread.updatedAt > 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "mt-0.5 block text-xs text-faint",
									children: formatDistanceToNow(thread.updatedAt, { addSuffix: true })
								}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "mt-0.5 block text-xs text-faint",
									children: "Empty"
								})]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								className: "mr-1 inline-flex size-11 shrink-0 items-center justify-center rounded-sm text-faint opacity-100 hover:text-danger md:opacity-0 md:group-hover:opacity-100 md:focus-visible:opacity-100",
								"aria-label": `Delete ${thread.title}`,
								onClick: () => remove(thread.id),
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Trash2, { className: "size-4" })
							})]
						}) }, thread.id);
					})
				})
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "border-t border-line p-3",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Link, {
					to: "/admin",
					onClick: () => onNavigate?.(),
					className: "flex h-11 items-center gap-2 rounded-md px-3 text-sm font-medium hover:bg-subtle",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(SlidersHorizontal, { className: "size-4" }), "Admin"]
				})
			})
		]
	});
}
function inlineNodes(text, key) {
	const pattern = /(`[^`]+`)|(\*\*[^*]+\*\*)|(\[[^\]]+\]\(https?:\/\/[^\s)]+\))/g;
	const nodes = [];
	let last = 0;
	let match;
	let index = 0;
	while (match = pattern.exec(text)) {
		if (match.index > last) nodes.push(text.slice(last, match.index));
		const token = match[0];
		const id = `${key}-${index++}`;
		if (token.startsWith("`")) nodes.push(/* @__PURE__ */ (0, import_jsx_runtime.jsx)("code", {
			className: "rounded-sm bg-subtle px-1 font-mono",
			children: token.slice(1, -1)
		}, id));
		else if (token.startsWith("**")) nodes.push(/* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", {
			className: "font-medium",
			children: token.slice(2, -2)
		}, id));
		else {
			const label = token.slice(1, token.indexOf("]"));
			const href = token.slice(token.indexOf("(") + 1, -1);
			nodes.push(/* @__PURE__ */ (0, import_jsx_runtime.jsx)("a", {
				href,
				target: "_blank",
				rel: "noreferrer",
				className: "underline decoration-line-strong underline-offset-4",
				children: label
			}, id));
		}
		last = match.index + token.length;
	}
	if (last < text.length) nodes.push(text.slice(last));
	return nodes;
}
function CodeBlock({ code }) {
	const [copied, setCopied] = (0, import_react.useState)(false);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "relative my-3 overflow-hidden rounded-md bg-subtle",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
			type: "button",
			className: "absolute top-2 right-2 inline-flex size-9 items-center justify-center rounded-sm text-muted hover:bg-elevated hover:text-fg",
			"aria-label": copied ? "Copied" : "Copy code",
			onClick: () => {
				navigator.clipboard.writeText(code).then(() => {
					setCopied(true);
					window.setTimeout(() => setCopied(false), 1200);
				});
			},
			children: copied ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Check, { className: "size-4" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Copy, { className: "size-4" })
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("pre", {
			className: "overflow-x-auto p-4 pr-12 font-mono text-sm leading-relaxed",
			children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("code", { children: code })
		})]
	});
}
function Markdown({ text }) {
	const blocks = text.split(/```/);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		className: "text-pretty",
		children: blocks.map((block, index) => {
			if (index % 2 === 1) {
				const nl = block.indexOf("\n");
				const code = (nl === -1 ? block : block.slice(nl + 1)).replace(/\n$/, "");
				return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(CodeBlock, { code }, index);
			}
			const lines = block.split("\n");
			const nodes = [];
			let list = [];
			const flush = (key) => {
				if (list.length === 0) return;
				nodes.push(/* @__PURE__ */ (0, import_jsx_runtime.jsx)("ul", {
					className: "my-2 list-disc space-y-1 pl-5",
					children: list.map((item, itemIndex) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("li", { children: inlineNodes(item, `${key}-${itemIndex}`) }, itemIndex))
				}, key));
				list = [];
			};
			lines.forEach((line, lineIndex) => {
				const key = `${index}-${lineIndex}`;
				const item = /^(?:[-*]|\d+\.)\s+(.*)/.exec(line);
				if (item) {
					list.push(item[1]);
					return;
				}
				flush(`list-${key}`);
				if (!line.trim()) return;
				if (line.startsWith("### ")) nodes.push(/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
					className: "mt-3 mb-1 text-base font-medium",
					children: inlineNodes(line.slice(4), key)
				}, key));
				else if (line.startsWith("## ")) nodes.push(/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
					className: "mt-3 mb-1 text-lg font-medium",
					children: inlineNodes(line.slice(3), key)
				}, key));
				else nodes.push(/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "my-2 leading-relaxed",
					children: inlineNodes(line, key)
				}, key));
			});
			flush(`list-end-${index}`);
			return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { children: nodes }, index);
		})
	});
}
var PROMPTS = [
	{
		index: "01",
		title: "Product paragraph",
		hint: "Say what the app is, in one calm paragraph.",
		body: "Rewrite this in one calm paragraph: a self-hosted chat app that stores conversations in your own database and calls outside models only when you allow it."
	},
	{
		index: "02",
		title: "Fail closed",
		hint: "Unknown price means the router does not send.",
		body: "Explain a fail-closed free-only model router in plain language. Unknown price means do not send."
	},
	{
		index: "03",
		title: "Small VPS",
		hint: "A short checklist for one box behind HTTPS.",
		body: "Give me a short deployment checklist for a single-user chat app on a small Linux VPS behind HTTPS."
	},
	{
		index: "04",
		title: "Dropped stream",
		hint: "Keep a partial reply if the connection dies.",
		body: "How should a chat client keep a partial reply if the stream drops halfway through?"
	}
];
function CopyButton({ text }) {
	const [copied, setCopied] = (0, import_react.useState)(false);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
		type: "button",
		className: "inline-flex h-9 items-center gap-1.5 rounded-sm px-2 text-xs text-faint hover:bg-subtle hover:text-fg",
		onClick: () => {
			navigator.clipboard.writeText(text).then(() => {
				setCopied(true);
				window.setTimeout(() => setCopied(false), 1200);
			});
		},
		children: [copied ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Check, { className: "size-3.5" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Copy, { className: "size-3.5" }), copied ? "Copied" : "Copy"]
	});
}
function Bubble({ message, canEdit, canRetry, onEdit, onRetry }) {
	if (message.role === "user") return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		className: "rise flex justify-end",
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "max-w-lg",
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "rounded-lg bg-subtle px-4 py-3 text-base leading-relaxed",
				children: message.content
			}), canEdit ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "mt-1 flex justify-end",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
					type: "button",
					className: "inline-flex h-9 items-center gap-1.5 rounded-sm px-2 text-xs text-faint hover:bg-subtle hover:text-fg",
					onClick: () => onEdit(message),
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Pencil, { className: "size-3.5" }), "Edit"]
				})
			}) : null]
		})
	});
	const pending = message.status === "streaming" && !message.content;
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("article", {
		className: "rise",
		"aria-live": "polite",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "mb-1 text-xs font-medium tracking-wide text-faint uppercase",
				children: "Assistant"
			}),
			pending ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "shimmer text-base",
				children: "Thinking"
			}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: message.status === "streaming" ? "caret" : void 0,
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Markdown, { text: message.content })
			}),
			message.status === "error" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "mt-2 text-sm text-danger",
				children: "The reply did not finish."
			}) : null,
			message.status === "done" && message.content ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "mt-1 flex items-center gap-1",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CopyButton, { text: message.content }), canRetry ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
					type: "button",
					className: "inline-flex h-9 items-center gap-1.5 rounded-sm px-2 text-xs text-faint hover:bg-subtle hover:text-fg",
					onClick: onRetry,
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(RefreshCw, { className: "size-3.5" }), "Retry"]
				}) : null]
			}) : null
		]
	});
}
function Thread({ onPrompt, onEdit, onRetry }) {
	const thread = useChatStore((state) => activeThread(state));
	const modelId = useChatStore((state) => state.modelId);
	const controls = useChatStore((state) => state.controls);
	const model = resolveModel(modelId, controls ?? defaultControls());
	const scroller = (0, import_react.useRef)(null);
	const end = (0, import_react.useRef)(null);
	(0, import_react.useEffect)(() => {
		const node = scroller.current;
		if (!node) return;
		if (node.scrollHeight - node.scrollTop - node.clientHeight < 160) end.current?.scrollIntoView({ block: "end" });
	}, [thread.messages]);
	if (thread.messages.length === 0) return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		className: "flex min-h-0 flex-1 flex-col justify-center overflow-y-auto px-4 py-8",
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "mx-auto w-full max-w-2xl",
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "text-xs font-medium tracking-widest text-faint uppercase",
					children: model.connected ? model.name : `${model.name} is locked`
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h2", {
					className: "mt-3 max-w-xl font-serif text-4xl leading-tight tracking-tight text-balance sm:text-5xl",
					children: ["What should we ", /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
						className: "italic",
						children: "work through?"
					})]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "mt-4 max-w-lg text-base leading-relaxed text-muted",
					children: "One quiet place for the models you already trust. This preview answers with Grok. Anything else fails closed until a key is stored on the server."
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "mt-8 grid grid-cols-1 gap-3 sm:grid-cols-2",
					children: PROMPTS.map((prompt) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
						type: "button",
						onClick: () => onPrompt(prompt.body),
						className: "rounded-lg border border-line bg-elevated p-4 text-left hover:border-line-strong hover:bg-subtle",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "font-mono text-xs text-faint",
								children: prompt.index
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "mt-2 block text-sm font-medium",
								children: prompt.title
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "mt-1 block text-sm leading-relaxed text-muted",
								children: prompt.hint
							})
						]
					}, prompt.index))
				})
			]
		})
	});
	const lastUser = [...thread.messages].reverse().find((message) => message.role === "user");
	const lastAssistant = [...thread.messages].reverse().find((message) => message.role === "assistant");
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		ref: scroller,
		className: "min-h-0 flex-1 overflow-y-auto",
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 py-8",
			children: [thread.messages.map((message) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Bubble, {
				message,
				canEdit: message.id === lastUser?.id && message.status !== "streaming",
				canRetry: message.id === lastAssistant?.id && message.status === "done" && !thread.messages.some((item) => item.status === "streaming"),
				onEdit,
				onRetry
			}, message.id)), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { ref: end })]
		})
	});
}
function apiPath(path) {
	if (typeof window === "undefined") return path;
	const prefix = previewPathPrefix(window.location.hostname, window.location.pathname);
	return prefix ? `${prefix}${path}` : path;
}
var CLOSED = "Not sent. This provider has no key on the server, so the router fails closed instead of guessing another model.";
function useSend() {
	const abortRef = (0, import_react.useRef)(null);
	const busyRef = (0, import_react.useRef)(false);
	const [error, setError] = (0, import_react.useState)(null);
	const streaming = useChatStore((state) => activeThread(state).messages.some((message) => message.status === "streaming"));
	async function send(raw) {
		const text = raw.trim();
		if (!text || streaming || busyRef.current) return;
		busyRef.current = true;
		setError(null);
		const state = useChatStore.getState();
		const controlsNow = state.controls ?? defaultControls();
		if (controlsNow.paused) {
			setError("Sending is paused in the admin panel.");
			busyRef.current = false;
			return;
		}
		const model = resolveModel(state.modelId, controlsNow);
		const started = state.beginExchange(text);
		if (!started) {
			busyRef.current = false;
			return;
		}
		if (!model.connected) {
			const note = model.id === "grok" ? "Not sent. Grok was closed in the admin panel, so the router fails closed." : CLOSED;
			useChatStore.getState().finishAssistant(started.conversationId, started.assistantId, "done", note);
			busyRef.current = false;
			return;
		}
		const history = useChatStore.getState().conversations.find((item) => item.id === started.conversationId)?.messages.filter((message) => message.id !== started.assistantId && message.content.trim()).slice(-12).map((message) => ({
			role: message.role,
			content: message.content
		})) ?? [];
		const controls = useChatStore.getState().controls ?? defaultControls();
		const controller = new AbortController();
		abortRef.current = controller;
		try {
			const response = await fetch(apiPath("/api/chat"), {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					messages: history,
					temperature: controls.temperature,
					maxTokens: controls.maxTokens,
					systemPrompt: controls.systemPrompt
				}),
				signal: controller.signal
			});
			if (!response.ok || !response.body) {
				let message = "The model could not answer.";
				try {
					const payload = await response.json();
					if (payload.error) message = payload.error;
				} catch {}
				useChatStore.getState().finishAssistant(started.conversationId, started.assistantId, "error", message);
				setError(message);
				return;
			}
			const reader = response.body.getReader();
			const decoder = new TextDecoder();
			let buffer = "";
			while (true) {
				const { done, value } = await reader.read();
				if (done) break;
				buffer += decoder.decode(value, { stream: true });
				const chunks = buffer.split("\n\n");
				buffer = chunks.pop() ?? "";
				for (const chunk of chunks) {
					const line = chunk.split("\n").find((item) => item.startsWith("data:"));
					if (!line) continue;
					const payload = JSON.parse(line.slice(5).trim());
					if (payload.error) {
						useChatStore.getState().finishAssistant(started.conversationId, started.assistantId, "error", payload.error);
						setError(payload.error);
						return;
					}
					if (payload.text) useChatStore.getState().appendAssistant(started.conversationId, started.assistantId, payload.text);
				}
			}
			useChatStore.getState().finishAssistant(started.conversationId, started.assistantId, "done", "The model returned an empty reply.");
		} catch (err) {
			if (controller.signal.aborted) {
				useChatStore.getState().finishAssistant(started.conversationId, started.assistantId, "done", "Stopped.");
				return;
			}
			const message = err instanceof Error ? err.message : "The reply stopped early.";
			useChatStore.getState().finishAssistant(started.conversationId, started.assistantId, "error", message);
			setError(message);
		} finally {
			busyRef.current = false;
			if (abortRef.current === controller) abortRef.current = null;
		}
	}
	function stop() {
		abortRef.current?.abort();
	}
	return {
		send,
		stop,
		streaming,
		error,
		clearError: () => setError(null)
	};
}
function Workspace() {
	const [menuOpen, setMenuOpen] = (0, import_react.useState)(false);
	const [modelsOpen, setModelsOpen] = (0, import_react.useState)(false);
	const [draft, setDraft] = (0, import_react.useState)("");
	const thread = useChatStore((state) => activeThread(state));
	const modelId = useChatStore((state) => state.modelId);
	const controls = useChatStore((state) => state.controls);
	const model = resolveModel(modelId, controls ?? defaultControls());
	const paused = (controls ?? defaultControls()).paused;
	const clearAll = useChatStore((state) => state.clearAll);
	const truncateFrom = useChatStore((state) => state.truncateFrom);
	const { send, stop, streaming, error } = useSend();
	const [confirmClear, setConfirmClear] = (0, import_react.useState)(false);
	(0, import_react.useEffect)(() => {
		useChatStore.persist.rehydrate();
	}, []);
	function submit(text = draft) {
		const next = text.trim();
		if (!next) return;
		setDraft("");
		send(next);
	}
	function edit(message) {
		setDraft(message.content);
		truncateFrom(message.id);
	}
	function retry() {
		const lastUser = [...activeThread(useChatStore.getState()).messages].reverse().find((message) => message.role === "user");
		if (!lastUser) return;
		truncateFrom(lastUser.id);
		send(lastUser.content);
	}
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "flex h-dvh overflow-hidden bg-bg text-fg",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("aside", {
				className: "hidden w-72 shrink-0 border-r border-line bg-sidebar md:flex",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Sidebar, {})
			}),
			menuOpen ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "fixed inset-0 z-40 md:hidden",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
					type: "button",
					className: "absolute inset-0 bg-fg/20",
					"aria-label": "Close menu",
					onClick: () => setMenuOpen(false)
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "sheet-in absolute inset-y-0 left-0 flex w-72 bg-sidebar",
					children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Sidebar, { onNavigate: () => setMenuOpen(false) })
				})]
			}) : null,
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex min-w-0 flex-1 flex-col",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("header", {
						className: "flex h-14 shrink-0 items-center gap-2 border-b border-line px-3",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								className: "inline-flex size-11 items-center justify-center rounded-md hover:bg-subtle md:hidden",
								"aria-label": "Open threads",
								onClick: () => setMenuOpen(true),
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Menu, { className: "size-5" })
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "min-w-0 flex-1",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "truncate text-sm font-medium",
									children: thread.title
								})
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Link, {
								to: "/admin",
								"aria-label": "Admin",
								className: "inline-flex size-11 items-center justify-center rounded-md hover:bg-subtle",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Settings, { className: "size-5" })
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								className: "inline-flex h-9 items-center gap-2 rounded-pill border border-line px-3 text-xs font-medium hover:bg-subtle xl:hidden",
								onClick: () => setModelsOpen(true),
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: `size-1.5 rounded-pill ${model.connected ? "bg-ok" : "bg-line-strong"}` }), model.name]
							})
						]
					}),
					paused ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "border-b border-line bg-subtle px-4 py-2 text-center text-sm text-muted",
						children: "Sending is paused. Resume it from the admin panel."
					}) : null,
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Thread, {
						onPrompt: submit,
						onEdit: edit,
						onRetry: retry
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Composer, {
						value: draft,
						onChange: setDraft,
						onSend: () => submit(),
						onStop: stop,
						streaming,
						error
					})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("aside", {
				className: "hidden w-72 shrink-0 flex-col border-l border-line bg-sidebar xl:flex",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "px-4 pt-5 pb-3",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "text-xs font-medium tracking-widest text-faint uppercase",
							children: "Models"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "mt-2 text-sm leading-relaxed text-muted",
							children: "A route opens only when the provider is connected. Unknown keys stay closed."
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "min-h-0 flex-1 overflow-y-auto px-3",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ModelList, {})
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "border-t border-line px-4 py-4",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "text-xs leading-relaxed text-faint",
							children: "Threads stay in this browser. Prompts leave only for a connected model."
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ClearThreads, {
							confirm: confirmClear,
							setConfirm: setConfirmClear,
							onClear: clearAll
						})]
					})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Dialog, {
				open: modelsOpen,
				onOpenChange: setModelsOpen,
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(DialogPortal, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(DialogOverlay, { className: "fixed inset-0 z-40 bg-fg/20" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(DialogContent, {
					className: "sheet-in fixed inset-y-0 right-0 z-50 flex w-full max-w-sm flex-col bg-sidebar outline-none",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center justify-between px-4 pt-4",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(DialogTitle, {
								className: "font-serif text-2xl tracking-tight",
								children: "Models"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(DialogClose, {
								className: "inline-flex size-11 items-center justify-center rounded-md hover:bg-subtle",
								"aria-label": "Close",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "size-5" })
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)(DialogDescription, {
							className: "px-4 pt-1 pb-4 text-sm text-muted",
							children: "Locked providers do not receive the prompt."
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "min-h-0 flex-1 overflow-y-auto px-3",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ModelList, { onPick: () => setModelsOpen(false) })
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "px-4 py-4",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ClearThreads, {
								confirm: confirmClear,
								setConfirm: setConfirmClear,
								onClear: clearAll
							})
						})
					]
				})] })
			})
		]
	});
}
function ClearThreads({ confirm, setConfirm, onClear }) {
	if (!confirm) return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
		type: "button",
		className: "mt-3 text-xs text-faint underline decoration-line-strong underline-offset-4 hover:text-fg",
		onClick: () => setConfirm(true),
		children: "Clear threads on this device"
	});
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "mt-3 flex items-center gap-3",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
			type: "button",
			className: "text-xs font-medium text-danger",
			onClick: () => {
				onClear();
				setConfirm(false);
			},
			children: "Clear all"
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
			type: "button",
			className: "text-xs text-muted",
			onClick: () => setConfirm(false),
			children: "Cancel"
		})]
	});
}
function Home() {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Workspace, {});
}
export { Home as component };
