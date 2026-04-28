import { addContextMenuPatch, NavContextMenuPatchCallback, removeContextMenuPatch } from "@api/ContextMenu";
import { DataStore } from "@api/index";
import { definePluginSettings } from "@api/Settings";
import { Logger } from "@utils/Logger";
import definePlugin, { OptionType } from "@utils/types";
import { findStoreLazy } from "@webpack";
import { FluxDispatcher, GuildMemberStore, GuildStore, Menu, UserStore } from "@webpack/common";

const logger = new Logger("AutoMuteRole");
const EXCEPTIONS_KEY = "AutoMuteRole_Exceptions";
const MUTED_KEY = "AutoMuteRole_MutedUsers";
const VoiceStateStore = findStoreLazy("VoiceStateStore");
const MediaEngineStore = findStoreLazy("MediaEngineStore");

let exceptions = new Set<string>();
let mutedUsers = new Set<string>();
const userChannelCache = new Map<string, string>();

const translations = {
    ru: {
        languageDesc: "Язык интерфейса плагина (контекст-меню и описаний настроек)",
        configDesc:
            "Роли для авто-мута. По одной паре на строку (или через запятую) в формате guildId:roleId. Пример: 123456789012345678:987654321098765432",
        whitelistDesc:
            "Белый список ролей: если у юзера в данной гильдии есть любая из этих ролей — он не будет замьючен (даже если есть мут-роль). Формат guildId:roleId, по одной паре на строку.",
        addException: "Добавить в исключения авто-мута",
        removeException: "Убрать из исключений авто-мута",
        clearMute: "Снять авто-мут (размутить)",
        addRoleMute: "Добавить роль в авто-мут",
        removeRoleMute: "Убрать роль из авто-мута",
        addRoleWhitelist: "Добавить роль в белый список",
        removeRoleWhitelist: "Убрать роль из белого списка",
    },
    en: {
        languageDesc: "Plugin UI language (context menus and settings descriptions)",
        configDesc:
            "Roles to auto-mute. One pair per line (or comma-separated), format guildId:roleId. Example: 123456789012345678:987654321098765432",
        whitelistDesc:
            "Role whitelist: if a user in this guild has any of these roles, they will NOT be muted (even if they have an auto-mute role). Format guildId:roleId, one per line.",
        addException: "Add to auto-mute exceptions",
        removeException: "Remove from auto-mute exceptions",
        clearMute: "Clear auto-mute (unmute)",
        addRoleMute: "Add role to auto-mute",
        removeRoleMute: "Remove role from auto-mute",
        addRoleWhitelist: "Add role to whitelist",
        removeRoleWhitelist: "Remove role from whitelist",
    },
} as const;

type LangKey = keyof typeof translations.ru;

function t(key: LangKey): string {
    const lang = (settings?.store?.language as keyof typeof translations) ?? "ru";
    return translations[lang]?.[key] ?? translations.ru[key];
}

const settings = definePluginSettings({
    language: {
        type: OptionType.SELECT,
        get description() { return t("languageDesc"); },
        options: [
            { label: "Русский", value: "ru", default: true },
            { label: "English", value: "en" },
        ],
    },
    config: {
        type: OptionType.STRING,
        get description() { return t("configDesc"); },
        default: "",
    },
    whitelist: {
        type: OptionType.STRING,
        get description() { return t("whitelistDesc"); },
        default: "",
    },
});

function parseGuildRoleMap(raw: string): Map<string, Set<string>> {
    const map = new Map<string, Set<string>>();
    for (const r of (raw || "").split(/[\n,]/)) {
        const line = r.trim();
        if (!line) continue;
        const [g, role] = line.split(":").map(s => s.trim());
        if (!g || !role) continue;
        let set = map.get(g);
        if (!set) {
            set = new Set();
            map.set(g, set);
        }
        set.add(role);
    }
    return map;
}

function getMaps() {
    return {
        mute: parseGuildRoleMap(settings.store.config),
        whitelist: parseGuildRoleMap(settings.store.whitelist),
    };
}

function serializeGuildRoleMap(map: Map<string, Set<string>>): string {
    const lines: string[] = [];
    for (const [g, roles] of map) {
        for (const r of roles) lines.push(`${g}:${r}`);
    }
    return lines.join("\n");
}

type ListField = "config" | "whitelist";

function isInList(field: ListField, guildId: string, roleId: string): boolean {
    return parseGuildRoleMap(settings.store[field]).get(guildId)?.has(roleId) ?? false;
}

function addToList(field: ListField, guildId: string, roleId: string) {
    const map = parseGuildRoleMap(settings.store[field]);
    let set = map.get(guildId);
    if (!set) {
        set = new Set();
        map.set(guildId, set);
    }
    if (set.has(roleId)) return;
    set.add(roleId);
    settings.store[field] = serializeGuildRoleMap(map);
}

function removeFromList(field: ListField, guildId: string, roleId: string) {
    const map = parseGuildRoleMap(settings.store[field]);
    const set = map.get(guildId);
    if (!set?.has(roleId)) return;
    set.delete(roleId);
    if (set.size === 0) map.delete(guildId);
    settings.store[field] = serializeGuildRoleMap(map);
}

async function loadStorage() {
    const ex = await DataStore.get<string[]>(EXCEPTIONS_KEY);
    exceptions = new Set(ex ?? []);
    const mu = await DataStore.get<string[]>(MUTED_KEY);
    mutedUsers = new Set(mu ?? []);
}

async function saveExceptions() {
    await DataStore.set(EXCEPTIONS_KEY, [...exceptions]);
}

async function saveMuted() {
    await DataStore.set(MUTED_KEY, [...mutedUsers]);
}

function hydrateChannelCache() {
    try {
        const all = VoiceStateStore.getAllVoiceStates?.();
        if (!all) return;
        for (const guildId of Object.keys(all)) {
            const guildStates = all[guildId];
            for (const userId of Object.keys(guildStates)) {
                const ch = guildStates[userId]?.channelId;
                if (ch) userChannelCache.set(userId, ch);
            }
        }
    } catch (e) {
        logger.warn("Не удалось предзаполнить кеш голосовых состояний", e);
    }
}

function applyLocalMute(userId: string, mute: boolean) {
    try {
        const current = MediaEngineStore.isLocalMute(userId);
        if (current !== mute) {
            FluxDispatcher.dispatch({
                type: "AUDIO_TOGGLE_LOCAL_MUTE",
                context: "default",
                userId,
            });
            logger.info(`Локально ${mute ? "замьючен" : "размьючен"} ${userId}`);
        }
    } catch (e) {
        logger.error(`Не удалось переключить локальный мут для ${userId}`, e);
    }
}

async function autoMute(userId: string) {
    applyLocalMute(userId, true);
    if (!mutedUsers.has(userId)) {
        mutedUsers.add(userId);
        await saveMuted();
    }
}

async function autoUnmute(userId: string) {
    applyLocalMute(userId, false);
    if (mutedUsers.has(userId)) {
        mutedUsers.delete(userId);
        await saveMuted();
    }
}

function reapplyPersistedMutes() {
    for (const userId of mutedUsers) {
        applyLocalMute(userId, true);
    }
    if (mutedUsers.size) {
        logger.info(`Восстановлен локальный мут для ${mutedUsers.size} пользователей`);
    }
}

function shouldMute(
    userId: string,
    guildId: string,
    maps: ReturnType<typeof getMaps>,
): boolean {
    if (exceptions.has(userId)) return false;
    const targetRoles = maps.mute.get(guildId);
    if (!targetRoles?.size) return false;

    const member = GuildMemberStore.getMember(guildId, userId);
    if (!member?.roles) return false;

    const whitelistRoles = maps.whitelist.get(guildId);
    if (whitelistRoles?.size && member.roles.some((r: string) => whitelistRoles.has(r))) {
        return false;
    }

    return member.roles.some((r: string) => targetRoles.has(r));
}

function muteAllInChannel(guildId: string, channelId: string, maps: ReturnType<typeof getMaps>) {
    try {
        const states = VoiceStateStore.getVoiceStatesForChannel?.(channelId);
        if (!states) return;
        const me = UserStore.getCurrentUser();
        const list = Array.isArray(states) ? states : Object.values(states);
        for (const vs of list as any[]) {
            const userId: string | undefined = vs?.userId ?? vs?.user?.id;
            if (!userId || userId === me?.id) continue;
            if (shouldMute(userId, guildId, maps)) {
                autoMute(userId);
            }
        }
    } catch (e) {
        logger.error("Не удалось замьютить пользователей в канале", e);
    }
}

function findMyVoiceLocation(): { guildId: string; channelId: string } | null {
    const me = UserStore.getCurrentUser();
    if (!me) return null;
    try {
        const all = VoiceStateStore.getAllVoiceStates?.();
        if (!all) return null;
        for (const guildId of Object.keys(all)) {
            const state = all[guildId]?.[me.id];
            if (state?.channelId) return { guildId, channelId: state.channelId };
        }
    } catch (e) {
        logger.warn("Не удалось определить мой голосовой канал", e);
    }
    return null;
}

function handleVoiceStates({ voiceStates }: { voiceStates: any[] }) {
    if (!voiceStates) return;
    const maps = getMaps();
    if (!maps.mute.size) return;
    const me = UserStore.getCurrentUser();

    for (const vs of voiceStates) {
        const userId: string = vs.userId;
        const channelId: string | null = vs.channelId ?? null;
        const guildId: string | null = vs.guildId ?? null;

        const prev = userChannelCache.get(userId);
        if (channelId) userChannelCache.set(userId, channelId);
        else userChannelCache.delete(userId);

        if (!channelId || !guildId) continue;
        if (channelId === prev) continue;

        if (userId === me?.id) {
            muteAllInChannel(guildId, channelId, maps);
            continue;
        }

        if (shouldMute(userId, guildId, maps)) {
            autoMute(userId);
        }
    }
}

const userContext: NavContextMenuPatchCallback = (children, props: any) => {
    const user = props?.user;
    if (!user) return;
    if (user.id === UserStore.getCurrentUser()?.id) return;

    const isExcepted = exceptions.has(user.id);
    const isMuted = mutedUsers.has(user.id);

    const items = [
        <Menu.MenuItem
            key="vc-automuterole-exception"
            id="vc-automuterole-exception"
            label={isExcepted ? t("removeException") : t("addException")}
            color={isExcepted ? "danger" : undefined}
            action={async () => {
                if (isExcepted) {
                    exceptions.delete(user.id);
                } else {
                    exceptions.add(user.id);
                    await autoUnmute(user.id);
                }
                await saveExceptions();
            }}
        />,
    ];

    if (isMuted) {
        items.push(
            <Menu.MenuItem
                key="vc-automuterole-clear"
                id="vc-automuterole-clear"
                label={t("clearMute")}
                color="danger"
                action={() => autoUnmute(user.id)}
            />,
        );
    }

    children.push(<Menu.MenuGroup>{items}</Menu.MenuGroup>);
};

const roleContext: NavContextMenuPatchCallback = (children, props: any) => {
    let id: string | undefined = props?.id;
    let guildId: string | undefined = props?.guildId;
    if (!id && props?.role) id = props.role.id;
    if (!guildId && props?.guild) guildId = props.guild.id;
    if (!id || !guildId) return;

    const guild = GuildStore.getGuild(guildId);
    const role = guild?.roles?.[id];
    if (!role) return;

    const roleId = id;
    const gId = guildId;
    const inMute = isInList("config", gId, roleId);
    const inWhitelist = isInList("whitelist", gId, roleId);

    const items = [
        <Menu.MenuItem
            key="vc-amr-role-mute"
            id="vc-amr-role-mute"
            label={inMute ? t("removeRoleMute") : t("addRoleMute")}
            color={inMute ? "danger" : undefined}
            action={() => {
                if (inMute) removeFromList("config", gId, roleId);
                else addToList("config", gId, roleId);
            }}
        />,
        <Menu.MenuItem
            key="vc-amr-role-wl"
            id="vc-amr-role-wl"
            label={inWhitelist ? t("removeRoleWhitelist") : t("addRoleWhitelist")}
            color={inWhitelist ? "danger" : undefined}
            action={() => {
                if (inWhitelist) removeFromList("whitelist", gId, roleId);
                else addToList("whitelist", gId, roleId);
            }}
        />,
    ];

    children.push(<Menu.MenuGroup>{items}</Menu.MenuGroup>);
};

export default definePlugin({
    name: "AutoMuteRole",
    description:
        "Локально мьютит пользователей с указанной ролью при заходе в голосовой канал и при моём заходе мьютит всех уже сидящих. Белый список ролей, личные исключения по ПКМ, конфиг ролей по ПКМ (с любого места где есть Copy Role ID). Список замьюченных хранится локально и переживает рестарт Discord.",
    authors: [{ name: "fx", id: 0n }],
    settings,

    async start() {
        await loadStorage();
        hydrateChannelCache();
        reapplyPersistedMutes();

        const myLoc = findMyVoiceLocation();
        if (myLoc) {
            muteAllInChannel(myLoc.guildId, myLoc.channelId, getMaps());
        }

        FluxDispatcher.subscribe("VOICE_STATE_UPDATES", handleVoiceStates);
        addContextMenuPatch("user-context", userContext);
        addContextMenuPatch("guild-context", userContext);
        addContextMenuPatch("dev-context", roleContext);
        addContextMenuPatch("guild-settings-role-context", roleContext);
    },

    stop() {
        FluxDispatcher.unsubscribe("VOICE_STATE_UPDATES", handleVoiceStates);
        removeContextMenuPatch("user-context", userContext);
        removeContextMenuPatch("guild-context", userContext);
        removeContextMenuPatch("dev-context", roleContext);
        removeContextMenuPatch("guild-settings-role-context", roleContext);
        userChannelCache.clear();
    },
});
