import { Plugin, Skill } from "@opencode/plugin"

/**
 * skill-loader
 *
 * A command cannot attach a skill by itself, and an `@skill-id` mention in a
 * command template arrives as plain text. This hook turns the marker into a real
 * skill attachment, deterministically, before admission.
 *
 * Command template:  @orchestrate\n\n$ARGUMENTS
 * Result: the marker is stripped and the `orchestrate` skill is attached.
 */
const MARKER = "@orchestrate"
const SKILL = "orchestrate"

export default Plugin.define({
  id: "skill-loader",
  async setup(ctx) {
    await ctx.session.hook("prompt", async (event) => {
      const text = event.prompt.text ?? ""
      if (!text.toLowerCase().includes(MARKER)) return

      // Remove only the marker, keep the mission text untouched.
      event.prompt.text = text.replace(/@orchestrate\b[ \t]*/i, "").replace(/^\s+/, "")

      try {
        const { data: skills } = await ctx.skill.list()
        if (!skills.some((item) => String(item.id) === SKILL)) return

        event.prompt.skills ??= []
        if (!event.prompt.skills.some((item) => String(item.id) === SKILL)) {
          event.prompt.skills.push({ id: Skill.ID.make(SKILL) })
        }
      } catch (error) {
        console.error("[skill-loader] failed to attach skill:", error)
      }
    })
  },
})
