import fs from "fs";
import path from "path";
import { EmbedBuilder, TextChannel, Guild, User } from "discord.js";

const DATA_FILE = path.join(process.cwd(), "data.json");

interface PunishmentRecord {
    id: number;
    guildId: string;
    userId: string;
    moderatorId: string;
    type: "ban" | "kick" | "timeout" | "warn";
    reason: string;
    duration: number | null;
    createdAt: string;
}

interface WarningRecord {
    id: number;
    guildId: string;
    userId: string;
    moderatorId: string;
    reason: string;
    createdAt: string;
}

interface StorageData {
    punishments: PunishmentRecord[];
    warnings: WarningRecord[];
    nextPunishmentId: number;
    nextWarningId: number;
}

function loadData(): StorageData {
    try {
        if (fs.existsSync(DATA_FILE)) {
            return JSON.parse(fs.readFileSync(DATA_FILE, "utf-8"));
        }
    } catch {}
    return { punishments: [], warnings: [], nextPunishmentId: 1, nextWarningId: 1 };
}

function saveData(data: StorageData): void {
    fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2), "utf-8");
}

function loadConfigCentral() {
    const configPath = path.join(process.cwd(), "ConfigCentral.json");
    try {
        if (fs.existsSync(configPath)) {
            return JSON.parse(fs.readFileSync(configPath, "utf-8"));
        }
    } catch {}
    return { cargos: {} };
}

export const configCentral = loadConfigCentral();

export function extractMemberId(member: any): string {
    const name = (member.nickname || member.user?.displayName || member.user?.username || "");
    const parts = name.split("|");
    if (parts.length > 0) {
        return parts[0].trim();
    }
    return member.id;
}

function loadConfig() {
    const configPath = path.join(process.cwd(), "config.json");
    if (fs.existsSync(configPath)) {
        return JSON.parse(fs.readFileSync(configPath, "utf-8"));
    }
    return {};
}

export async function registerPunishment(
    guildId: string,
    userId: string,
    moderatorId: string,
    type: "ban" | "kick" | "timeout" | "warn",
    reason: string,
    duration?: number
) {
    const data = loadData();
    const record: PunishmentRecord = {
        id: data.nextPunishmentId++,
        guildId,
        userId,
        moderatorId,
        type,
        reason,
        duration: duration ?? null,
        createdAt: new Date().toISOString()
    };
    data.punishments.push(record);
    saveData(data);
    return record;
}

export async function registerWarning(
    guildId: string,
    userId: string,
    moderatorId: string,
    reason: string
) {
    const data = loadData();
    const record: WarningRecord = {
        id: data.nextWarningId++,
        guildId,
        userId,
        moderatorId,
        reason,
        createdAt: new Date().toISOString()
    };
    data.warnings.push(record);
    saveData(data);
    return record;
}

export async function getWarnings(guildId: string, userId: string) {
    const data = loadData();
    return data.warnings
        .filter(w => w.guildId === guildId && w.userId === userId)
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

export async function getWarningCount(guildId: string, userId: string) {
    const data = loadData();
    return data.warnings.filter(w => w.guildId === guildId && w.userId === userId).length;
}

export async function clearWarnings(guildId: string, userId: string) {
    const data = loadData();
    data.warnings = data.warnings.filter(w => !(w.guildId === guildId && w.userId === userId));
    saveData(data);
}

export async function getPunishmentHistory(guildId: string, userId: string) {
    const data = loadData();
    return data.punishments
        .filter(p => p.guildId === guildId && p.userId === userId)
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

export async function sendPunishmentLog(
    guild: Guild,
    type: string,
    target: User,
    moderator: User,
    reason: string,
    duration?: string
) {
    const config = loadConfig();
    if (!config.punishmentLogChannelId) return;

    const logChannel = guild.channels.cache.get(config.punishmentLogChannelId) as TextChannel;
    if (!logChannel) return;

    const embed = new EmbedBuilder()
        .setColor(getColorForType(type))
        .setTitle(`${getEmojiForType(type)} ${type.toUpperCase()}`)
        .setDescription(`**Usuário:** ${target} (\`${target.id}\`)\n**Moderador:** ${moderator} (\`${moderator.id}\`)\n**Motivo:** ${reason}`)
        .setFooter({ text: `ID: ${target.id}` })
        .setTimestamp();

    if (duration) {
        embed.addFields({ name: "Duração", value: duration, inline: true });
    }

    await logChannel.send({ embeds: [embed] });
}

function getColorForType(type: string): number {
    const colors: Record<string, number> = {
        ban: 0xED4245, kick: 0xFEE75C, timeout: 0xFBB23D, warn: 0x3B82F6, unban: 0x22C55E
    };
    return colors[type] ?? 0x2B2D31;
}

function getEmojiForType(type: string): string {
    const emojis: Record<string, string> = {
        ban: "🔨", kick: "👢", timeout: "⏰", warn: "⚠️", unban: "✅"
    };
    return emojis[type] ?? "📌";
}
