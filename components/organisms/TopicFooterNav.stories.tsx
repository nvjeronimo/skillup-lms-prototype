import type { Decorator, Meta, StoryObj } from "@storybook/react-vite";
import { TopicFooterNav } from "./TopicFooterNav";

/**
 * Phone width, with the mobile default of larger touch targets. The sm controls
 * are 36px in the DS; this attribute is what makes them measure 44px (Nelson, 9 Dec 2026).
 */
const mobileLargeTargets: Decorator = (Story) => (
  <div data-large-targets="" style={{ width: 375, marginInline: "auto" }}>
    <Story />
  </div>
);

const meta: Meta<typeof TopicFooterNav> = {
  title: "Organisms/Topic Footer Nav",
  component: TopicFooterNav,
  tags: ["autodocs"],
  parameters: { layout: "fullscreen" },
  args: {
    position: 7,
    total: 15,
    title: "Introduction to the DMAIC methodology",
    milestone: "Topic",
    previousDisabled: false,
    nextDisabled: false,
  },
  argTypes: {
    milestone: { control: "select", options: ["Topic", "Module", "Course"] },
  },
};
export default meta;

type Story = StoryObj<typeof TopicFooterNav>;

export const Default: Story = {};
export const NextDisabled: Story = { args: { nextDisabled: true } };
export const PreviousDisabled: Story = { args: { previousDisabled: true, position: 1 } };
export const LastOfModule: Story = { args: { milestone: "Module", position: 9, total: 9 } };
export const LastOfCourse: Story = { args: { milestone: "Course", position: 9, total: 9 } };
export const Compact: Story = {
  name: "Mobile (compact)",
  args: { compact: true },
  decorators: [mobileLargeTargets],
};
export const MobileFirstTopic: Story = {
  name: "Mobile · first topic",
  args: { compact: true, previousDisabled: true, position: 1, total: 15 },
  decorators: [mobileLargeTargets],
};
export const MobileLastTopic: Story = {
  name: "Mobile · last topic",
  args: { compact: true, nextDisabled: true, position: 15, total: 15 },
  decorators: [mobileLargeTargets],
};
export const MobileLargeTargets: Story = {
  name: "Mobile · large targets",
  args: {
    compact: true,
    position: 16,
    total: 38,
    title: "Creating impactful ad copy with effective prompts",
  },
  decorators: [mobileLargeTargets],
};
export const MobileTopicComplete: Story = {
  name: "Mobile · topic complete",
  args: {
    compact: true,
    topicComplete: true,
    position: 16,
    total: 38,
    title: "Creating impactful ad copy with effective prompts",
  },
  decorators: [mobileLargeTargets],
};
export const CompactLastOfModule: Story = {
  name: "Mobile · last of module",
  args: { compact: true, milestone: "Module", position: 9, total: 9 },
  decorators: [mobileLargeTargets],
};
export const MobileEndOfCourse: Story = {
  name: "Mobile · end of course",
  args: { compact: true, milestone: "Course", position: 38, total: 38 },
  decorators: [mobileLargeTargets],
};
