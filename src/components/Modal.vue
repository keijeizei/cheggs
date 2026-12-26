<template>
  <div class="modal-overlay" v-if="isOpen" @click.self="closeModal">
    <div class="modal">
      <slot></slot>
      <button class="close-button" @click="closeModal">Close</button>
    </div>
  </div>
</template>

<script setup>
import { onBeforeUnmount, onMounted } from "vue";

const props = defineProps({
  isOpen: Boolean,
  closeModal: Function,
});

const handleKeydown = (event) => {
  if (event.key === "Escape" && props.isOpen) {
    props.closeModal?.();
  }
};

onMounted(() => window.addEventListener("keydown", handleKeydown));
onBeforeUnmount(() => window.removeEventListener("keydown", handleKeydown));
</script>

<style scoped>
.modal-overlay {
  position: fixed;
  z-index: 10;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background-color: rgba(4, 9, 17, 0.72);
  /* backdrop-filter: blur(1px); */
  display: flex;
  justify-content: center;
  align-items: center;
}

.modal {
  display: flex;
  flex-direction: column;
  gap: 12px;
  width: 360px;
  max-width: calc(100vw - 32px);
  box-sizing: border-box;
  padding: 24px 20px;
  background-color: rgba(13, 26, 44, 0.94);
  backdrop-filter: blur(8px);
  border: 1px solid #2a4568;
  border-radius: 8px;
  box-shadow: 5px 10px 25px rgba(0, 4, 10, 0.6);
}

.close-button {
  width: 100%;
  box-sizing: border-box;
  padding: 10px 20px;
  border: 1px solid #335780;
  border-radius: 5px;
  background-color: #18304d;
  color: #dbe8f8;
  font-size: 16px;
  cursor: pointer;
  transition:
    background-color 0.15s ease,
    border-color 0.15s ease;
}

.close-button:hover {
  background-color: #23446a;
  border-color: #4f7eaf;
}
</style>
