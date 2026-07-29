import axios from "axios";

const API_URL = "http://localhost:5001/api/items"; // Update if needed

export const getItems = async () => {
  try {
    const response = await axios.get(API_URL);
    return response.data;
  } catch (error) {
    console.error("Error fetching items:", error);
    return [];
  }
};

export const addItem = async (name) => {
  try {
    const response = await axios.post(API_URL, { name });
    return response.data;
  } catch (error) {
    console.error("Error adding item:", error);
    return null;
  }
};
