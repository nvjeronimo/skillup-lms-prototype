import type { Meta, StoryObj } from "@storybook/react-vite";
import { TopicActionBar } from "@/components/molecules/TopicActionBar";
import { OraBadge, oraBadgeCatalog } from "./oraBadges";
import styles from "./OraBadges.stories.module.css";

const meta: Meta<typeof OraBadge> = {
  title: "Views/ORA badges",
  component: OraBadge,
  parameters: { layout: "padded" },
};
export default meta;

type Story = StoryObj<typeof OraBadge>;

/** Every ORA status and action badge, Size=sm and no icon, through the DS Badge. */
export const AllStates: Story = {
  render: () => (
    <ul className={styles.list}>
      {oraBadgeCatalog().map(({ id, badge }) => (
        <li key={id} className={styles.row}>
          <OraBadge badge={badge} />
          <span className={`sk-text-body-small-regular ${styles.caption}`}>{id}</span>
        </li>
      ))}
      <li className={styles.row}>
        <TopicActionBar state="completed" />
        <span className={`sk-text-body-small-regular ${styles.caption}`}>Marked as completed</span>
      </li>
    </ul>
  ),
};
