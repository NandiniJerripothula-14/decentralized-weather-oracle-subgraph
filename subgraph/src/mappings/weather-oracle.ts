import { BigInt, Bytes } from "@graphprotocol/graph-ts";
import {
  WeatherRequested as WeatherRequestedEvent,
  WeatherReported as WeatherReportedEvent
} from "../../generated/WeatherOracle/WeatherOracle";
import { WeatherReport, WeatherRequest } from "../../generated/schema";

/**
 * @notice Handler for WeatherRequested event
 * Creates an immutable record of weather data queries
 */
export function handleWeatherRequested(event: WeatherRequestedEvent): void {
  let request = new WeatherRequest(event.params.requestId);
  request.city = event.params.city;
  request.requester = event.params.requester;
  request.timestamp = event.block.timestamp;
  request.save();
}

/**
 * @notice Handler for WeatherReported event
 * Processes on-chain fulfilled weather data idempotently and creates/updates WeatherReport entity
 */
export function handleWeatherReported(event: WeatherReportedEvent): void {
  let report = WeatherReport.load(event.params.requestId);

  if (report == null) {
    report = new WeatherReport(event.params.requestId);
  }

  report.city = event.params.city;
  report.temperature = event.params.temperature.toI32();
  report.description = event.params.description;
  report.timestamp = event.params.timestamp;
  
  // Try loading request entity to associate requester address, or fallback to zero address
  let request = WeatherRequest.load(event.params.requestId);
  if (request != null) {
    report.requester = request.requester;
  } else {
    report.requester = Bytes.fromHexString("0x0000000000000000000000000000000000000000");
  }

  report.save();
}
