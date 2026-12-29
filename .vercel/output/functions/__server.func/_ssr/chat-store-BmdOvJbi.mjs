import { n as persist, r as create, t as createJSONStorage } from "../_libs/zustand.mjs";
import { r as defaultControls } from "./router-D0g9WQk-.mjs";
// node_modules/.nitro/vite/services/ssr/assets/chat-store-BmdOvJbi.js
var WELCOME_ID = "welcome";
function welcomeThread() {
	return {
		id: WELCOME_ID,
		title: "New thread",
		updatedAt: 0,
		messages: []
	};
}
function titleFrom(text) {
	const clean = text.replace(/\s+/g, " ").trim();
	if (!clean) return "New thread";
	return clean.length > 46 ? `${clean.slice(0, 46)}…` : clean;
}
var useChatStore = create()(persist((set, get) => ({
	conversations: [welcomeThread()],
	activeId: WELCOME_ID,
	modelId: "grok",
	controls: defaultControls(),
	setModel: (id) => set({ modelId: id }),
	patchControls: (patch) => set((state) => {
		return { controls: {
			...state.controls ?? defaultControls(),
			...patch
		} };
	}),
	setShown: (id, shown) => set((state) => {
		const controls = state.controls ?? defaultControls();
		const nextShown = {
			...controls.shown,
			[id]: shown
		};
		const stillVisible = state.modelId === id ? shown : nextShown[state.modelId];
		const fallback = Object.keys(nextShown).find((key) => nextShown[key]) ?? "grok";
		return {
			modelId: stillVisible ? state.modelId : fallback,
			controls: {
				...controls,
				shown: nextShown
			}
		};
	}),
	resetControls: () => set({
		controls: defaultControls(),
		modelId: "grok"
	}),
	newThread: () => {
		const current = get().conversations.find((item) => item.id === get().activeId);
		if (current && current.messages.length === 0) return;
		const thread = {
			id: crypto.randomUUID(),
			title: "New thread",
			updatedAt: Date.now(),
			messages: []
		};
		set((state) => ({
			conversations: [thread, ...state.conversations],
			activeId: thread.id
		}));
	},
	select: (id) => set({ activeId: id }),
	remove: (id) => {
		const rest = get().conversations.filter((item) => item.id !== id);
		if (rest.length === 0) {
			const thread = welcomeThread();
			set({
				conversations: [thread],
				activeId: thread.id
			});
			return;
		}
		set({
			conversations: rest,
			activeId: get().activeId === id ? rest[0].id : get().activeId
		});
	},
	clearAll: () => {
		const thread = welcomeThread();
		set({
			conversations: [thread],
			activeId: thread.id
		});
	},
	truncateFrom: (messageId) => {
		set((state) => ({ conversations: state.conversations.map((thread) => {
			if (thread.id !== state.activeId) return thread;
			const index = thread.messages.findIndex((message) => message.id === messageId);
			if (index < 0) return thread;
			return {
				...thread,
				messages: thread.messages.slice(0, index)
			};
		}) }));
	},
	beginExchange: (content) => {
		const text = content.trim();
		if (!text) return null;
		const state = get();
		const conversationId = state.activeId;
		const assistantId = crypto.randomUUID();
		const now = Date.now();
		set({ conversations: state.conversations.map((thread) => {
			if (thread.id !== conversationId) return thread;
			const user = {
				id: crypto.randomUUID(),
				role: "user",
				content: text,
				createdAt: now
			};
			const assistant = {
				id: assistantId,
				role: "assistant",
				content: "",
				status: "streaming",
				createdAt: now
			};
			const title = thread.messages.length === 0 ? titleFrom(text) : thread.title;
			return {
				...thread,
				title,
				updatedAt: now,
				messages: [
					...thread.messages,
					user,
					assistant
				]
			};
		}) });
		return {
			conversationId,
			assistantId
		};
	},
	appendAssistant: (conversationId, messageId, delta) => {
		if (!delta) return;
		set((state) => ({ conversations: state.conversations.map((thread) => {
			if (thread.id !== conversationId) return thread;
			return {
				...thread,
				messages: thread.messages.map((message) => message.id === messageId ? {
					...message,
					content: message.content + delta
				} : message)
			};
		}) }));
	},
	finishAssistant: (conversationId, messageId, status, fallback) => {
		set((state) => ({ conversations: state.conversations.map((thread) => {
			if (thread.id !== conversationId) return thread;
			return {
				...thread,
				updatedAt: Date.now(),
				messages: thread.messages.map((message) => {
					if (message.id !== messageId) return message;
					const content = message.content.trim() ? message.content : fallback ?? "";
					return {
						...message,
						content,
						status
					};
				})
			};
		}) }));
	}
}), {
	name: "orvyneloa-threads",
	storage: createJSONStorage(() => localStorage),
	skipHydration: true,
	partialize: (state) => ({
		conversations: state.conversations,
		activeId: state.activeId,
		modelId: state.modelId,
		controls: state.controls
	})
}));
function activeThread(state) {
	return state.conversations.find((thread) => thread.id === state.activeId) ?? state.conversations[0];
}
export { useChatStore as n, activeThread as t };
