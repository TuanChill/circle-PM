import {
  AcknowledgeIntegrationDeliveryRequest,
  ClaimIntegrationDeliveriesRequest,
  ConsumeIntegrationLinkCodeRequest,
  FailIntegrationDeliveryRequest,
  MarkIntegrationDestinationRemovedRequest,
  PROJECT_GRPC_SERVICE,
  UpdateIntegrationDestinationRequest,
} from '@app/common';
import { EntityManager, RequestContext } from '@mikro-orm/core';
import { Controller } from '@nestjs/common';
import { GrpcMethod } from '@nestjs/microservices';
import { IntegrationDeliveryService } from './integration-delivery.service';
import { IntegrationLinkCodeService } from './integration-link-code.service';

/** Internal-only gRPC surface for channel adapters such as telegram-bot-service. */
@Controller()
export class IntegrationDeliveryGrpcController {
  constructor(
    private readonly deliveries: IntegrationDeliveryService,
    private readonly linkCodes: IntegrationLinkCodeService,
    private readonly em: EntityManager,
  ) {}

  @GrpcMethod(PROJECT_GRPC_SERVICE, 'ClaimIntegrationDeliveries')
  claimIntegrationDeliveries(request: ClaimIntegrationDeliveriesRequest) {
    return RequestContext.create(this.em, () => this.deliveries.claim(request));
  }

  @GrpcMethod(PROJECT_GRPC_SERVICE, 'AcknowledgeIntegrationDelivery')
  acknowledgeIntegrationDelivery(request: AcknowledgeIntegrationDeliveryRequest) {
    return RequestContext.create(this.em, () => this.deliveries.acknowledge(request));
  }

  @GrpcMethod(PROJECT_GRPC_SERVICE, 'FailIntegrationDelivery')
  failIntegrationDelivery(request: FailIntegrationDeliveryRequest) {
    return RequestContext.create(this.em, () => this.deliveries.fail(request));
  }

  @GrpcMethod(PROJECT_GRPC_SERVICE, 'UpdateIntegrationDestination')
  updateIntegrationDestination(request: UpdateIntegrationDestinationRequest) {
    return RequestContext.create(this.em, () =>
      this.deliveries.updateDestination(
        request.channel,
        request.oldDestinationId,
        request.newDestinationId,
      ),
    );
  }

  @GrpcMethod(PROJECT_GRPC_SERVICE, 'MarkIntegrationDestinationRemoved')
  markIntegrationDestinationRemoved(request: MarkIntegrationDestinationRemovedRequest) {
    return RequestContext.create(this.em, () =>
      this.deliveries.markDestinationRemoved(
        request.channel,
        request.destinationId,
        request.errorCode,
      ),
    );
  }

  @GrpcMethod(PROJECT_GRPC_SERVICE, 'ConsumeIntegrationLinkCode')
  consumeIntegrationLinkCode(request: ConsumeIntegrationLinkCodeRequest) {
    return RequestContext.create(this.em, () => this.linkCodes.consume(request));
  }
}
