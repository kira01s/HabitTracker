import { FlexWidget, TextWidget } from "react-native-android-widget";

interface Habit {
  id?: string;
  name: string;
  emoji?: string;
  lastCompletedDate?: string | null;
  streak?: number;
}

interface HabitWidgetProps {
  habits: Habit[];
  doneCount: number;
  totalCount: number;
  todayMoodEmoji?: string;
}

const TODAY = new Date().toDateString();

export function HabitWidget({
  habits,
  doneCount,
  totalCount,
  todayMoodEmoji,
}: HabitWidgetProps) {
  const visibleHabits = habits.slice(0, 3);

  return (
    <FlexWidget
      style={{
        height: "match_parent",
        width: "match_parent",
        flexDirection: "column",
        backgroundColor: "#ffffff",
        borderRadius: 20,
        overflow: "hidden",
      }}
    >
      {/* ── Header ─────────────────────────────────── */}
      <FlexWidget
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          backgroundColor: "#7C3AED",
          paddingHorizontal: 14,
          paddingVertical: 9,
        }}
      >
        <TextWidget
          text="🌟 HabitTracker"
          style={{ color: "#ffffff", fontSize: 13, fontWeight: "bold" }}
        />
        <FlexWidget
          style={{ flexDirection: "row", alignItems: "center" }}
        >
          {todayMoodEmoji ? (
            <TextWidget
              text={`${todayMoodEmoji}  `}
              style={{ fontSize: 14, color: "#ffffff" }}
            />
          ) : null}
          <TextWidget
            text={`${doneCount}/${totalCount} ✅`}
            style={{ color: "#E9D5FF", fontSize: 12 }}
          />
        </FlexWidget>
      </FlexWidget>

      {/* ── Habits list ────────────────────────────── */}
      <FlexWidget
        style={{
          flex: 1,
          flexDirection: "column",
          paddingHorizontal: 12,
          paddingVertical: 4,
        }}
      >
        {visibleHabits.length === 0 ? (
          <FlexWidget
            style={{ flex: 1, alignItems: "center", justifyContent: "center" }}
          >
            <TextWidget
              text="Open app to add habits"
              style={{ color: "#aaa", fontSize: 12 }}
            />
          </FlexWidget>
        ) : (
          visibleHabits.map((habit) => {
            const isDone = habit.lastCompletedDate === TODAY;
            return (
              <FlexWidget
                key={habit.id ?? habit.name}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  flex: 1,
                }}
                clickAction="COMPLETE_HABIT"
                clickActionData={{ habitId: habit.id ?? habit.name }}
              >
                <TextWidget
                  text={habit.emoji ?? "⭐"}
                  style={{ fontSize: 16 }}
                />
                <TextWidget
                  text={`  ${habit.name}`}
                  style={{
                    flex: 1,
                    fontSize: 12,
                    color: isDone ? "#A78BFA" : "#1F1235",
                  }}
                />
                <TextWidget
                  text={isDone ? "✅" : "⬜"}
                  style={{ fontSize: 14 }}
                />
              </FlexWidget>
            );
          })
        )}
      </FlexWidget>

      {/* ── Footer progress bar ────────────────────── */}
      <FlexWidget
        style={{
          height: 4,
          backgroundColor: "#EDE9FE",
          marginHorizontal: 0,
        }}
      >
        <FlexWidget
          style={{
            height: 4,
            backgroundColor: "#7C3AED",
            width: `${totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0}%`,
          }}
        />
      </FlexWidget>
    </FlexWidget>
  );
}
