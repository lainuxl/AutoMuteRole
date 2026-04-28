# AutoMuteRole

A Vencord userplugin that **locally mutes** Discord users based on their server roles, with a whitelist, per-user exceptions, and right-click role configuration.

Vencord-плагин, который **локально мьютит** пользователей Discord по их ролям на сервере, с белым списком, личными исключениями и настройкой через правый клик по роли.

---

## What it does / Что делает

#### EN
AutoMuteRole automatically applies a **local mute** (the same as right-click → Mute, only on your client) to users who have a configured role:

- When a user with the configured role **joins a voice channel** → muted instantly.
- When **you** join a voice channel → all users currently in it with the role are muted.
- The mute list is **persistent** — it survives Discord restarts and is reapplied on plugin start, even if Discord forgets the local mute state.
- A **role whitelist** lets you exempt users who hold any of the listed roles (e.g. friends, mods).
- **Per-user exceptions** can be toggled via right-click on any user.
- Roles can be added to / removed from auto-mute and whitelist with **right-click on the role** (server settings, role mention, role pill in profile).
- Fully **client-side** — no server permissions required. Nothing is sent to Discord's servers, no one else sees the mute.

#### RU
AutoMuteRole автоматически ставит **локальный мут** (тот же самый, что и правый клик → Mute — действует только у тебя) пользователям, у которых есть настроенная роль:

- Когда юзер с настроенной ролью **заходит в голосовой канал** → мьютится мгновенно.
- Когда **ты** заходишь в голосовой канал → все, кто уже там сидит с этой ролью, мьютятся.
- Список замьюченных **сохраняется** между перезапусками Discord и восстанавливается при старте плагина, даже если Discord забыл локальный мут.
- **Белый список ролей** — пользователи с любой ролью из этого списка не мьютятся (например, друзья или модераторы).
- **Личные исключения** для конкретных юзеров переключаются правым кликом.
- Роли можно добавлять / удалять из авто-мута и белого списка **правым кликом по роли** (настройки сервера, упоминание роли, role pill в профиле).
- Работает **полностью на клиенте** — права на сервере не нужны. На сервер ничего не отправляется, никто не видит мут.

---

## Installation / Установка

#### EN
This is a Vencord **userplugin**. You need a custom Vencord build with userplugins enabled.

1. Clone Vencord and place this folder under `src/userplugins/AutoMuteRole/`.
2. Build & install Vencord with `pnpm install && pnpm build && pnpm inject`.
3. Restart Discord, open Vencord settings → Plugins, enable **AutoMuteRole**.

Full custom plugin guide: <https://docs.vencord.dev/installing/custom-plugins/>

#### RU
Это Vencord **userplugin**. Нужна кастомная сборка Vencord с включённой поддержкой userplugins.

1. Склонируй Vencord и положи папку плагина в `src/userplugins/AutoMuteRole/`.
2. Собери и установи Vencord: `pnpm install && pnpm build && pnpm inject`.
3. Перезапусти Discord, открой настройки Vencord → Plugins, включи **AutoMuteRole**.

Полный гайд по кастомным плагинам: <https://docs.vencord.dev/installing/custom-plugins/>

#### Folder layout / Структура папки
```
Vencord/
└── src/
    └── userplugins/
        └── AutoMuteRole/
            ├── index.tsx
            └── README.md
```

#### Build commands / Команды сборки
```bash
git clone https://github.com/Vendicated/Vencord
cd Vencord
# put AutoMuteRole into src/userplugins/
pnpm install
pnpm build
pnpm inject
```

---

## Configuration / Настройка

#### EN
Open Vencord → Plugins → AutoMuteRole settings.

| Setting | Description |
|---|---|
| **Language** | UI language for context menus and setting descriptions (RU / EN). |
| **Auto-mute roles** | List of `guildId:roleId` pairs (one per line or comma-separated). Users with any of these roles will be muted on voice join. |
| **Whitelist roles** | List of `guildId:roleId` pairs. If a user has **any** of these roles in their guild, they are NOT muted, even if they have an auto-mute role. |

#### RU
Vencord → Plugins → AutoMuteRole → шестерёнка.

| Настройка | Описание |
|---|---|
| **Язык** | Язык интерфейса плагина (контекст-меню и описания настроек). RU / EN. |
| **Роли для авто-мута** | Список `guildId:roleId` (по строке или через запятую). Юзеры с любой из этих ролей мьютятся при заходе в войс. |
| **Белый список ролей** | Список `guildId:roleId`. Если у юзера в этой гильдии есть **любая** из этих ролей — он не будет замьючен, даже если есть мут-роль. |

#### Example / Пример
```
# Auto-mute roles / Роли для авто-мута
123456789012345678:111111111111111111
987654321098765432:222222222222222222

# Whitelist / Белый список
123456789012345678:333333333333333333
```

---

## Right-click on a role / Правый клик по роли

#### EN
Enable **Developer Mode** in Discord (Settings → Advanced → Developer Mode), then right-click on a role anywhere it shows a context menu with `Copy Role ID`:

- Server Settings → Roles → role row
- `@RoleMention` in chat
- Role pill on a member's profile popout

You'll see two extra menu items:

- **Add role to auto-mute** / **Remove role from auto-mute**
- **Add role to whitelist** / **Remove role from whitelist**

#### RU
Включи **Developer Mode** в Discord (Настройки → Расширенные → Режим разработчика), затем правый клик по роли в любом месте, где показывается `Copy Role ID`:

- Настройки сервера → Роли → строка роли
- `@упоминание` роли в чате
- Role pill в попапе профиля участника

Появятся два дополнительных пункта:

- **Добавить роль в авто-мут** / **Убрать роль из авто-мута**
- **Добавить роль в белый список** / **Убрать роль из белого списка**

---

## Per-user exceptions / Личные исключения

#### EN
Right-click any user (member list, profile, message author, etc.):

- **Add to auto-mute exceptions** — user will never be auto-muted (and is unmuted right now if currently muted).
- **Remove from auto-mute exceptions** — restores auto-mute behavior.
- **Clear auto-mute (unmute)** — appears only if the user is in the persistent mute list; clears their entry without adding to exceptions.

#### RU
Правый клик по любому пользователю (список участников, профиль, автор сообщения и т.д.):

- **Добавить в исключения авто-мута** — юзер никогда не будет замьючен авто-матически (и сразу размьючивается, если был замьючен).
- **Убрать из исключений авто-мута** — поведение возвращается к авто-муту.
- **Снять авто-мут (размутить)** — появляется только если юзер сейчас в списке замьюченных; убирает его из списка без добавления в исключения.

---

## How it works / Как работает

#### EN
- Subscribes to `VOICE_STATE_UPDATES` via `FluxDispatcher`. Tracks per-user channel changes to detect actual joins (vs. mic toggles, video, etc.).
- Local mute is toggled via `FluxDispatcher.dispatch({ type: "AUDIO_TOGGLE_LOCAL_MUTE", context: "default", userId })`, gated by `MediaEngineStore.isLocalMute(userId)` to avoid loops.
- Member roles are read from `GuildMemberStore.getMember(guildId, userId)`.
- Persistent state (muted users + exceptions) is stored in Vencord's `DataStore` (IndexedDB).
- Role context menu patches `dev-context` and `guild-settings-role-context`, validating role identity via `GuildStore.getGuild(guildId).roles[id]`.

#### RU
- Подписка на `VOICE_STATE_UPDATES` через `FluxDispatcher`. Отслеживает смену канала по юзеру, чтобы отличить реальный заход от переключения микро/видео.
- Локальный мут переключается через `FluxDispatcher.dispatch({ type: "AUDIO_TOGGLE_LOCAL_MUTE", context: "default", userId })`, с предварительной проверкой `MediaEngineStore.isLocalMute(userId)` чтобы не зациклиться.
- Роли участника читаются из `GuildMemberStore.getMember(guildId, userId)`.
- Персистентное состояние (список замьюченных + исключения) хранится в `DataStore` Vencord (IndexedDB).
- Контекст-меню роли патчит `dev-context` и `guild-settings-role-context`, проверяет, что это действительно роль, через `GuildStore.getGuild(guildId).roles[id]`.

---

## No permissions required / Права на сервере не нужны

#### EN
The mute is **purely local** — other users and the server cannot see that you've muted someone.

| Feature | Server permission needed |
|---|---|
| Auto-mute on join | None |
| Mute everyone when you join | None |
| Reading member roles | None (client-side store) |
| Whitelist & exceptions | None |
| Role right-click menu | None (Developer Mode only for `Copy Role ID` placement) |
| Persistence | None |

#### RU
Мут **полностью локальный** — другие пользователи и сервер не видят, что ты кого-то замьютил.

| Фича | Право на сервере |
|---|---|
| Авто-мут при заходе | Не нужно |
| Мут всех при моём заходе | Не нужно |
| Чтение ролей участника | Не нужно (клиентский стор) |
| Белый список и исключения | Не нужно |
| Меню ПКМ на роли | Не нужно (Developer Mode только для отображения `Copy Role ID`) |
| Персистентность | Не нужно |
