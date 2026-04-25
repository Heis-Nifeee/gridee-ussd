import dotenv from "dotenv";
import express from "express";

import { routeUssdMenu } from "./router";

dotenv.config();

const app = express();
const port = Number(process.env.PORT) || 3001;

app.use(express.urlencoded({ extended: false }));
app.use(express.json());

app.get("/", (_req, res) => {
  res.status(200).json({ status: "ok", service: "gridee-ussd" });
});

app.post("/ussd", (req, res) => {
  const {
    sessionId = "",
    serviceCode = "",
    phoneNumber = "",
    text = ""
  } = req.body as Record<string, string>;

  const response = routeUssdMenu({
    sessionId,
    serviceCode,
    phoneNumber,
    text
  });

  res.type("text/plain").send(response);
});

app.listen(port, () => {
  console.log(`USSD server listening on port ${port}`);
});
